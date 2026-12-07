// members missing from the vendored spicetify.d.ts, which can be undefined on some Spotify versions

declare namespace Spicetify {
	namespace PopupModal {
		/** the modal is removed from the document when hidden */
		const isConnected: boolean;
	}

	namespace ReactComponent {
		const Chip: any;
		/** some resolve after startup */
		const Cards: Record<string, any> | undefined;
	}
}
