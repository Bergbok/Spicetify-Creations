import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
	name: string;
	children: ReactNode;
}

interface ErrorBoundaryState {
	error?: unknown;
	componentStack?: string;
}

const BUTTON = {
	padding: '6px 16px',
	border: '1px solid currentColor',
	borderRadius: 9999,
	background: 'none',
	color: 'inherit',
	fontWeight: 700,
	cursor: 'pointer'
};

function describe(error: unknown): string {
	return error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error);
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
	override state: ErrorBoundaryState = {};

	static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
		return { error };
	}

	override componentDidCatch(error: unknown, info: ErrorInfo): void {
		console.error(`[${this.props.name}]`, error, info.componentStack);
		this.setState({ componentStack: info.componentStack ?? undefined });
	}

	override render(): ReactNode {
		const { error, componentStack } = this.state;
		if (error === undefined) return this.props.children;

		const details = [
			`${this.props.name} crashed`,
			`Spotify ${Spicetify.Platform?.version ?? 'unknown'}, Spicetify ${Spicetify.Config?.version ?? 'unknown'}`,
			describe(error),
			componentStack ? `Component stack:${componentStack}` : ''
		]
			.join('\n\n')
			.trim();

		return (
			<div style={{ padding: 32, color: 'var(--spice-text, #fff)' }}>
				<h1 style={{ fontSize: '1.5rem', marginBottom: 8 }}>{this.props.name} crashed</h1>
				<p style={{ marginBottom: 16 }}>
					Please include the details below when{' '}
					<a
						href='https://github.com/Bergbok/Spicetify-Creations/issues/new/choose'
						style={{ textDecoration: 'underline' }}>
						reporting this
					</a>
					.
				</p>
				<div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
					<button type='button' style={BUTTON} onClick={() => void navigator.clipboard.writeText(details)}>
						Copy details
					</button>
					<button
						type='button'
						style={BUTTON}
						onClick={() => this.setState({ error: undefined, componentStack: undefined })}>
						Try again
					</button>
				</div>
				<pre
					style={{
						overflow: 'auto',
						whiteSpace: 'pre-wrap',
						userSelect: 'text',
						fontSize: '0.8125rem',
						opacity: 0.8
					}}>
					{details}
				</pre>
			</div>
		);
	}
}
