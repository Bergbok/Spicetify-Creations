import MiniSearch, { type Query } from 'minisearch';

/**
 * tag search syntax:
 *
 * folk happy                  space separated tags are combined with the default operator (match mode setting)
 * folk AND happy, folk && happy, folk & happy
 * folk OR jazz, folk || jazz, folk | jazz
 * !exciting, NOT exciting     excludes playlists with the tag
 * (folk AND happy) OR jazz    parentheses group
 * [year:*                     trailing * matches tags starting with "[year:", a lone * matches every tagged playlist
 * "AND"                       quotes match literally, for tags that look like syntax
 *
 * Precedence, from tightest: NOT, AND, OR, spaces. So `rock OR metal !live` means `(rock OR metal) AND NOT live`:
 * excluded tags narrow down everything else that's separated by spaces, regardless of the default operator,
 * which is also how `!` behaved before operators existed
 */

export type Operator = 'AND' | 'OR';

export type QueryNode =
	| { type: 'term'; value: string; prefix: boolean }
	| { type: 'all' }
	| { type: 'not'; node: QueryNode }
	| { type: 'and' | 'or'; nodes: QueryNode[] };

interface Token {
	kind: 'term' | 'and' | 'or' | 'not' | '(' | ')';
	text: string;
	quoted: boolean;
	start: number;
	end: number;
}

const KEYWORDS = new Map<string, Token['kind']>([
	['AND', 'and'],
	['&&', 'and'],
	['&', 'and'],
	['OR', 'or'],
	['||', 'or'],
	['|', 'or'],
	['NOT', 'not']
]);

export function tokenize(query: string): Token[] {
	const tokens: Token[] = [];

	for (let i = 0; i < query.length;) {
		const char = query[i]!;
		const start = i;

		if (/\s/.test(char)) {
			i++;
		} else if (char === '(' || char === ')') {
			tokens.push({ kind: char, text: char, quoted: false, start, end: ++i });
		} else if (char === '!') {
			tokens.push({ kind: 'not', text: char, quoted: false, start, end: ++i });
		} else if (char === '"') {
			const close = query.indexOf('"', i + 1);
			i = close === -1 ? query.length : close + 1;
			tokens.push({
				kind: 'term',
				text: query.slice(start + 1, close === -1 ? i : close),
				quoted: true,
				start,
				end: i
			});
		} else {
			while (i < query.length && !/[\s()]/.test(query[i]!)) i++;
			const text = query.slice(start, i);
			tokens.push({ kind: KEYWORDS.get(text) ?? 'term', text, quoted: false, start, end: i });
		}
	}

	return tokens;
}

function combine(type: 'and' | 'or', nodes: QueryNode[]): QueryNode | undefined {
	if (nodes.length <= 1) return nodes[0];
	return { type, nodes: nodes.flatMap((node) => (node.type === type ? node.nodes : [node])) };
}

/**
 * parses a search query, recovering from incomplete input (unclosed parentheses, dangling operators)
 * so results can update while typing
 *
 * @returns `undefined` for queries without any terms
 */
export function parse(query: string, defaultOperator: Operator): QueryNode | undefined {
	const tokens = tokenize(query);
	const implicit = defaultOperator === 'AND' ? 'and' : 'or';
	let position = 0;

	const peek = () => tokens[position]?.kind;
	const startsOperand = () => peek() === 'term' || peek() === 'not' || peek() === '(';

	/**
	 * space separated expressions
	 *
	 * @param nested whether the group is in parentheses, at the top level unexpected tokens are skipped instead
	 */
	function parseGroup(nested: boolean): QueryNode | undefined {
		const included: QueryNode[] = [];
		const excluded: QueryNode[] = [];

		while (position < tokens.length) {
			if (startsOperand()) {
				const node = parseOr();
				if (node) (node.type === 'not' ? excluded : included).push(node);
			} else if (nested) {
				break;
			} else {
				// e.g. a stray ")" or a leading operator
				position++;
			}
		}

		if (excluded.length === 0) return combine(implicit, included);
		return { type: 'and', nodes: [combine(implicit, included) ?? { type: 'all' }, ...excluded] };
	}

	function parseOr(): QueryNode | undefined {
		const nodes: QueryNode[] = [];
		do {
			const node = parseAnd();
			if (node) nodes.push(node);
		} while (peek() === 'or' && ++position);
		return combine('or', nodes);
	}

	function parseAnd(): QueryNode | undefined {
		const nodes: QueryNode[] = [];
		do {
			const node = parseUnary();
			if (node) nodes.push(node);
		} while (peek() === 'and' && ++position);
		return combine('and', nodes);
	}

	function parseUnary(): QueryNode | undefined {
		if (!startsOperand()) return undefined;
		const token = tokens[position++]!;

		switch (token.kind) {
			case 'not': {
				const node = parseUnary();
				return node && (node.type === 'not' ? node.node : { type: 'not', node });
			}
			case '(': {
				const node = parseGroup(true);
				if (peek() === ')') position++;
				return node;
			}
			case 'term': {
				if (!token.quoted && token.text === '*') return { type: 'all' };
				const prefix = !token.quoted && token.text.length > 1 && token.text.endsWith('*');
				return { type: 'term', value: prefix ? token.text.slice(0, -1) : token.text, prefix };
			}
		}
	}

	return parseGroup(false);
}

/** converts a parsed query into a MiniSearch query expression tree */
export function toMiniSearchQuery(node: QueryNode): Query {
	switch (node.type) {
		case 'all':
			return MiniSearch.wildcard;
		case 'term':
			return { queries: [node.value], prefix: node.prefix };
		case 'not':
			return { combineWith: 'AND_NOT', queries: [MiniSearch.wildcard, toMiniSearchQuery(node.node)] };
		case 'or':
			return { combineWith: 'OR', queries: node.nodes.map(toMiniSearchQuery) };
		case 'and': {
			const included = node.nodes
				.filter((child) => child.type !== 'not' && child.type !== 'all')
				.map(toMiniSearchQuery);
			const excluded = node.nodes.flatMap((child): Query[] =>
				child.type === 'not' ? [toMiniSearchQuery(child.node)] : []
			);
			const base: Query =
				included.length === 0
					? MiniSearch.wildcard
					: included.length === 1
						? included[0]!
						: { combineWith: 'AND', queries: included };
			return excluded.length === 0 ? base : { combineWith: 'AND_NOT', queries: [base, ...excluded] };
		}
	}
}

/** lowercased tags mentioned in a query, used to highlight them */
export function getQueryTags(query: string): { included: Set<string>; excluded: Set<string> } {
	const included = new Set<string>();
	const excluded = new Set<string>();

	(function visit(node: QueryNode | undefined, negated: boolean) {
		if (node?.type === 'term' && !node.prefix) (negated ? excluded : included).add(node.value.toLowerCase());
		else if (node?.type === 'not') visit(node.node, !negated);
		else if (node?.type === 'and' || node?.type === 'or') node.nodes.forEach((child) => visit(child, negated));
	})(parse(query, 'OR'), false);

	return { included, excluded };
}

/** quotes tags that would otherwise be parsed as syntax */
function formatTag(tag: string): string {
	return KEYWORDS.has(tag) || tag === '*' || /[\s()"]|^!/.test(tag) ? `"${tag.replaceAll('"', '')}"` : tag;
}

/** removes every mention of a tag from a query, including a `!` directly in front of it */
export function removeTagFromQuery(query: string, tag: string): string {
	const tokens = tokenize(query);
	let result = query;

	for (let i = tokens.length - 1; i >= 0; i--) {
		const token = tokens[i]!;
		if (token.kind !== 'term' || token.text.toLowerCase() !== tag.toLowerCase()) continue;

		const previous = tokens[i - 1];
		const start = previous?.text === '!' && previous.end === token.start ? previous.start : token.start;
		result = result.slice(0, start) + result.slice(token.end);
	}

	return result.replace(/\s+/g, ' ').trimStart();
}

/** the word being typed at the end of a query, without leading `!` or `(` */
export function getPartialTag(query: string): string {
	return /(?:^|\s)[!(]*([^\s!()]*)$/.exec(query)?.[1] ?? '';
}

/** replaces the word being typed with a tag (keeping a leading `!` or `(`), or appends the tag */
export function completeTag(query: string, tag: string): string {
	const partial = getPartialTag(query);
	const base = partial ? query.slice(0, -partial.length) : query.replace(/[^\s!(]$/, '$& ');
	return `${base}${formatTag(tag)} `;
}
