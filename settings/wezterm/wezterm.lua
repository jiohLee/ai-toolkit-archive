local wezterm = require 'wezterm'
local config = wezterm.config_builder()

config.default_cwd = 'D:\\projects\\vscode-pjts'

-- Appearance
config.font = wezterm.font('JetBrains Mono')
config.font_size = 12.0
config.color_scheme = 'OneDark (base16)'

return config
