# Security policy

## Reporting a problem

Please report security problems privately, not in a public issue. On GitHub, open the repository's **Security** tab and choose **Report a vulnerability**. You'll get a reply within 7 days.

Useful details: what you found, how to reproduce it, and which version of the plugin you used (see `.claude-plugin/plugin.json`).

## Never share your API key

Portfolio Lab never asks for your Alpha Vantage API key in a chat and never stores it. In the Claude app the key lives in your Alpha Vantage connector. In Claude Code you type it at the page builder's hidden prompt, in your own terminal. Don't paste it into an issue, a pull request or a chat with anyone, including the maintainer. If you think your key was exposed, get a new one from [Alpha Vantage](https://www.alphavantage.co/support/#api-key) and reconnect the connector.

## Supported versions

Fixes go into the latest release. Update the plugin in Claude to get them.
