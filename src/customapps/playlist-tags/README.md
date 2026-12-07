# Playlist Tags

Tag your playlists, then find and play them with tag searches.

> If you like it, please consider starring it on GitHub 🌟

<p align="center">
	<img src="https://github.com/Bergbok/Spicetify-Creations/assets/66174189/0a6eba1b-6038-4661-b5b4-67c43cc07194"/>
</p>

## Adding tags

- Click the + button on a playlist's page
- Right-click playlists or folders and select "Add tags"
- Use mass tagging in settings to tag your whole library, e.g. `[year:2020]` from descriptions or `[artist:Name]` from tracks

Tags can't contain spaces. Right-click a tag to remove it from that playlist, or from every playlist on the Search and All Tags tabs.

<p align="center">
	<img src="https://github.com/Bergbok/Spicetify-Creations/assets/66174189/df48a94e-a8f3-4c52-a7b6-5dbf194f0a52"/>
</p>

## Searching

Click tags or type a query. The play button queues every track of the results, without duplicates.

| Query                                 | Matches playlists tagged                                   |
| ------------------------------------- | ---------------------------------------------------------- |
| `fusion happy`                        | `fusion` or `happy` (or both, depending on the dropdown)   |
| `fusion AND happy`, `fusion && happy` | `fusion` and `happy`                                       |
| `fusion OR jazz`, `fusion \|\| jazz`  | `fusion` or `jazz`                                         |
| `fusion !live`, `fusion NOT live`     | `fusion` but not `live`                                    |
| `(fusion AND happy) OR jazz`          | parentheses group                                          |
| `[year:*`                             | any tag starting with `[year:`                             |
| `* ![year:*`                          | anything without a year tag, as `*` matches every playlist |
| `"AND"`                               | the tag `AND`                                              |

Precedence is `NOT`, `AND`, `OR`, then spaces, so `rock OR metal !live` excludes live playlists from both.  
Matching is case-insensitive.

<p align="center">
	<img src="https://github.com/Bergbok/Spicetify-Creations/assets/66174189/2d368f0e-e48f-49b0-8d60-2401f3a7baf9"/>
</p>

## Installation

1. Install [Spicetify](https://spicetify.app/docs/getting-started)
2. Download `playlist-tags.zip` from the [latest release](https://github.com/Bergbok/Spicetify-Creations/releases?q=playlist-tags)
3. Extract it into Spicetify's `CustomApps` folder (`~/.config/spicetify/CustomApps` on Linux and macOS, `%appdata%\spicetify\CustomApps` on Windows)
4. Run `spicetify config custom_apps playlist-tags`
5. Run `spicetify apply`
