import { useEffect } from 'react';
import { platform } from '@/lib/platform.ts';
import { toggleRecentlyPlayed } from './recently-played.ts';

export default function App() {
	useEffect(() => {
		const { History } = platform();
		void toggleRecentlyPlayed();

		if ((History.index ?? History.entries.length - 1) > 0) History.goBack();
		else History.replace('/');
	}, []);

	return null;
}
