local wezterm = require 'wezterm'
local config = wezterm.config_builder()

-- Appearance
config.font = wezterm.font('JetBrains Mono')
config.font_size = 12.0
config.color_scheme = 'OneDark (base16)'

return config
