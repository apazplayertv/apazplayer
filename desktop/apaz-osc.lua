-- ApazPlayer Modern Cinema OSC (Windows & macOS)
-- Replaces mpv's built-in OSC with a sleek streaming-style controller:
-- smooth gradients, rounded accent seekbar with hover timecode preview,
-- dedicated -10s/+10s controls with accumulating HUD feedback, inline volume,
-- playback speed, interactive Audio & Subtitles popovers, and end-time display.

local mp = require 'mp'
local assdraw = require 'mp.assdraw'

-- ---------------------------------------------------------------------------
-- Configuration & Localization
-- ---------------------------------------------------------------------------
local raw_opts = mp.get_property_native('options/script-opts', {}) or {}
local lang = tostring(raw_opts['apaz-lang'] or 'fr')
local opt_live = raw_opts['apaz-live'] == 'yes'
local opt_has_next = raw_opts['apaz-has-next'] == 'yes'

local STRINGS = {
  fr = {
    live = 'EN DIRECT',
    ends_at = 'Fin à %s',
    audio = 'Audio',
    subtitles = 'Sous-titres',
    auto = 'Automatique',
    off = 'Désactivés',
    unknown = 'Piste',
    next_ep = 'Suivant',
    buffering = 'Chargement',
    speed = 'Vitesse',
    muted = 'Muet',
    volume = 'Volume',
    no_tracks = 'Aucune piste disponible',
    fill = 'Remplir',
    fit = 'Ajuster',
    tip_play = 'Lecture / Pause (Espace)',
    tip_rw = 'Reculer 10s · Clic droit -30s',
    tip_ff = 'Avancer 10s · Clic droit +30s',
    tip_mute = 'Muet (M)',
    tip_speed = 'Vitesse · Clic droit 1x',
    tip_format = 'Format image (C)',
    tip_audio = 'Piste audio (A)',
    tip_sub = 'Sous-titres (S)',
    tip_next = 'Épisode suivant (N)',
    tip_fs = 'Plein écran (F)',
    tip_min = 'Réduire',
    tip_max = 'Agrandir / Restaurer',
    tip_close = 'Fermer (Q)',
  },
  en = {
    live = 'LIVE',
    ends_at = 'Ends at %s',
    audio = 'Audio',
    subtitles = 'Subtitles',
    auto = 'Automatic',
    off = 'Off',
    unknown = 'Track',
    next_ep = 'Next',
    buffering = 'Buffering',
    speed = 'Speed',
    muted = 'Muted',
    volume = 'Volume',
    no_tracks = 'No tracks available',
    fill = 'Fill',
    fit = 'Fit',
    tip_play = 'Play / Pause (Space)',
    tip_rw = 'Back 10s · Right-click -30s',
    tip_ff = 'Forward 10s · Right-click +30s',
    tip_mute = 'Mute (M)',
    tip_speed = 'Speed · Right-click 1x',
    tip_format = 'Aspect Fill / Fit (C)',
    tip_audio = 'Audio track (A)',
    tip_sub = 'Subtitles (S)',
    tip_next = 'Next episode (N)',
    tip_fs = 'Fullscreen (F)',
    tip_min = 'Minimize',
    tip_max = 'Maximize / Restore',
    tip_close = 'Close (Q)',
  },
  es = {
    live = 'EN DIRECTO',
    ends_at = 'Termina a las %s',
    audio = 'Audio',
    subtitles = 'Subtítulos',
    auto = 'Automático',
    off = 'Desactivados',
    unknown = 'Pista',
    next_ep = 'Siguiente',
    buffering = 'Cargando',
    speed = 'Velocidad',
    muted = 'Silencio',
    volume = 'Volumen',
    no_tracks = 'Sin pistas disponibles',
  },
  pt = {
    live = 'AO VIVO',
    ends_at = 'Termina às %s',
    audio = 'Áudio',
    subtitles = 'Legendas',
    auto = 'Automático',
    off = 'Desativadas',
    unknown = 'Faixa',
    next_ep = 'Seguinte',
    buffering = 'A carregar',
    speed = 'Velocidade',
    muted = 'Sem som',
    volume = 'Volume',
    no_tracks = 'Sem faixas disponíveis',
  },
  ar = {
    live = 'مباشر',
    ends_at = 'ينتهي %s',
    audio = 'الصوت',
    subtitles = 'الترجمة',
    auto = 'تلقائي',
    off = 'إيقاف',
    unknown = 'مسار',
    next_ep = 'التالي',
    buffering = 'جارٍ التحميل',
    speed = 'السرعة',
    muted = 'صامت',
    volume = 'الصوت',
    no_tracks = 'لا توجد مسارات',
  },
}
local T = STRINGS[lang] or STRINGS.fr

-- Palette (ASS BGR hex: &HBBGGRR&)
local C = {
  accent       = 'FFB845', -- #45b8ff ApazPlayer cyan-blue
  accent_soft  = 'FFE79F', -- #9fe7ff Soft cyan highlight
  white        = 'FFF7ED', -- #edf7ff Crisp white
  muted        = 'CCB49B', -- #9bb4cc Muted slate
  dim          = '8F7A68', -- #687a8f Dim text
  bg_panel     = '221207', -- #071222 Deep navy glass
  bg_hover     = '3A2413', -- #13243a Hover surface
  border       = '6B4A2C', -- #2c4a6b Subtle glass border
  black        = '0A0602', -- #02060a Deep scrim
  live_red     = '5E4DFF', -- #ff4d5e Live dot / close hover
  wing_light   = 'FFF4C8', -- #c8f4ff Apaz bird upper wing
  wing_deep    = 'EB7C42', -- #427ceb Apaz bird lower wing
  track_bg     = 'FFFFFF', -- Track base (with alpha)
}

local FONT = (package.config:sub(1, 1) == '\\') and 'Segoe UI' or 'Helvetica Neue'
local SPEEDS = { 0.75, 1.0, 1.25, 1.5, 1.75, 2.0 }

-- ---------------------------------------------------------------------------
-- State
-- ---------------------------------------------------------------------------
local state = {
  -- Screen virtual dimensions (height fixed at 720, width proportional)
  osd_w = 1280,
  osd_h = 720,
  vw = 1280,
  vh = 720,

  -- Mouse
  mx = -1,
  my = -1,
  mouse_in_window = false,
  dragging_seek = false,
  dragging_vol = false,
  hover_id = nil,

  -- Visibility & fade animation
  vis_target = 1.0,
  vis_alpha = 1.0,
  last_activity = mp.get_time(),
  hide_delay = 2.6,

  -- Media properties
  title = '',
  paused = false,
  eof = false,
  buffering = false,
  time_pos = 0,
  duration = 0,
  cache_end = 0,
  volume = 50,
  muted = false,
  speed = 1.0,
  fullscreen = false,
  maximized = false,
  panscan = 0.0,
  mbtn_captured = false,
  dock_rect = nil,
  tracks = {},
  aid = 'auto',
  sid = 'no',
  show_remaining = true,

  -- Popover menu ('audio' | 'sub' | nil)
  menu_kind = nil,
  menu_items = {},
  menu_selected = 1,

  -- Transient HUD feedbacks
  seek_hud = nil,   -- { delta = number, until_t = number, start_t = number }
  center_hud = nil, -- { icon = 'play'|'pause'|'vol'|'speed', text = string, until_t = number }

  -- Single vs double click on video surface
  last_video_click = 0,
  click_timer = nil,

  -- Hitboxes rebuilt each render
  hitboxes = {},
  seek_rect = nil,
  vol_rect = nil,
  menu_rect = nil,
}

local overlay = mp.create_osd_overlay('ass-events')
local dirty = true

-- ---------------------------------------------------------------------------
-- Utilities
-- ---------------------------------------------------------------------------
local function clamp(v, lo, hi)
  if v < lo then return lo end
  if v > hi then return hi end
  return v
end

local function ass_escape(str)
  if not str then return '' end
  str = tostring(str)
  str = str:gsub('\\', '\\\226\128\139')
  str = str:gsub('{', '\\{')
  str = str:gsub('}', '\\}')
  str = str:gsub('\n', ' ')
  return str
end

local function format_time(sec)
  if not sec or sec ~= sec then return '0:00' end
  local neg = sec < 0
  sec = math.floor(math.abs(sec) + 0.5)
  local h = math.floor(sec / 3600)
  local m = math.floor((sec % 3600) / 60)
  local s = sec % 60
  local prefix = neg and '-' or ''
  if h > 0 then
    return string.format('%s%d:%02d:%02d', prefix, h, m, s)
  end
  return string.format('%s%02d:%02d', prefix, m, s)
end

local function truncate(str, max_chars)
  if not str then return '' end
  local count, i, len = 0, 1, #str
  while i <= len do
    local b = str:byte(i)
    local step = (b >= 240 and 4) or (b >= 224 and 3) or (b >= 192 and 2) or 1
    count = count + 1
    if count > max_chars then
      return str:sub(1, i - 1) .. '…'
    end
    i = i + step
  end
  return str
end

local function alpha_hex(opacity)
  -- ASS alpha: 00 = opaque, FF = transparent
  local a = math.floor(clamp(1.0 - opacity, 0, 1) * 255 + 0.5)
  return string.format('%02X', a)
end

local function is_live_stream()
  if opt_live then return true end
  return (not state.duration or state.duration <= 0)
end

local function update_virtual_size()
  local w, h = mp.get_osd_size()
  if w and h and w > 0 and h > 0 then
    state.osd_w = w
    state.osd_h = h
    state.vh = 720
    state.vw = math.max(640, math.floor(720 * (w / h) + 0.5))
  end
end

local function mouse_to_virtual(mx, my)
  if state.osd_w <= 0 or state.osd_h <= 0 then return -1, -1 end
  return mx * (state.vw / state.osd_w), my * (state.vh / state.osd_h)
end

local function point_in_rect(x, y, r)
  return r and x >= r.x1 and x <= r.x2 and y >= r.y1 and y <= r.y2
end

local function request_render()
  dirty = true
end

local function touch_activity()
  state.last_activity = mp.get_time()
  state.vis_target = 1.0
  request_render()
end

-- ---------------------------------------------------------------------------
-- Vector Drawing Helpers (ASS \p1)
-- ---------------------------------------------------------------------------
local function draw_round_rect(x1, y1, x2, y2, r, color, opacity, border_color, border_w, border_opacity)
  local a = assdraw.ass_new()
  a:draw_start()
  a:round_rect_cw(x1, y1, x2, y2, math.min(r, (x2 - x1) / 2, (y2 - y1) / 2))
  a:draw_stop()
  local bord = ''
  if border_color and border_w and border_w > 0 then
    bord = string.format('\\bord%.2f\\3c&H%s&\\3a&H%s&', border_w, border_color, alpha_hex(border_opacity or opacity))
  else
    bord = '\\bord0'
  end
  return string.format('{\\an7\\pos(0,0)%s\\shad0\\1c&H%s&\\1a&H%s&}%s',
    bord, color, alpha_hex(opacity), a.text)
end

local function draw_circle(cx, cy, r, color, opacity, border_color, border_w)
  return draw_round_rect(cx - r, cy - r, cx + r, cy + r, r, color, opacity, border_color, border_w)
end

local function draw_vector(cx, cy, path_str, color, opacity, scale)
  local sc = scale or 100
  return string.format('{\\an7\\pos(%.1f,%.1f)\\bord0\\shad0\\1c&H%s&\\1a&H%s&\\fscx%d\\fscy%d\\p1}%s{\\p0}',
    cx, cy, color, alpha_hex(opacity), sc, sc, path_str)
end

local function draw_text(x, y, align, size, text, color, opacity, bold, shadow)
  local b = bold and '\\b1' or '\\b0'
  local sh = shadow and '\\shad1.2\\4c&H000000&\\4a&H88&' or '\\shad0'
  return string.format('{\\an%d\\pos(%.1f,%.1f)\\fn%s\\fs%.1f%s\\bord0%s\\1c&H%s&\\1a&H%s&}%s',
    align, x, y, FONT, size, b, sh, color, alpha_hex(opacity), ass_escape(text))
end

-- Crisp vector icon paths (centered around 0,0 in ~24x24 space)
local ICONS = {
  play = 'm -5 -8 l 9 0 l -5 8',
  pause = 'm -7 -8 l -2 -8 l -2 8 l -7 8 m 2 -8 l 7 -8 l 7 8 l 2 8',
  -- Rewind double chevron
  rw = 'm 1 -7 l -8 0 l 1 7 l 1 -7 m 9 -7 l 0 0 l 9 7 l 9 -7',
  -- Fast-forward double chevron
  ff = 'm -9 -7 l 0 0 l -9 7 l -9 -7 m -1 -7 l 8 0 l -1 7 l -1 -7',
  -- Speaker body + waves
  vol_high = 'm -9 -3 l -5 -3 l 0 -7 l 0 7 l -5 3 l -9 3 m 3 -4 l 5 -4 l 5 4 l 3 4 m 7 -7 l 9 -7 l 9 7 l 7 7',
  vol_low  = 'm -9 -3 l -5 -3 l 0 -7 l 0 7 l -5 3 l -9 3 m 3 -4 l 5 -4 l 5 4 l 3 4',
  vol_mute = 'm -9 -3 l -5 -3 l 0 -7 l 0 7 l -5 3 l -9 3 m 3 -4 l 5 -4 l 9 4 l 7 4 m 9 -4 l 7 -4 l 3 4 l 5 4',
  -- Next episode (triangle + bar)
  next = 'm -8 -7 l 3 0 l -8 7 m 5 -7 l 8 -7 l 8 7 l 5 7',
  -- Audio equalizer bars
  audio = 'm -8 -3 l -6 -3 l -6 5 l -8 5 m -3 -7 l -1 -7 l -1 7 l -3 7 m 2 -4 l 4 -4 l 4 6 l 2 6 m 7 -2 l 9 -2 l 9 4 l 7 4',
  -- Subtitles box with text lines
  sub = 'm -9 -6 l 9 -6 l 9 6 l -9 6 m -7 -4 l -7 4 l 7 4 l 7 -4 m -5 0 l 1 0 l 1 2 l -5 2 m 3 0 l 5 0 l 5 2 l 3 2',
  -- Fullscreen enter (4 corners)
  fs_enter = 'm -8 -8 l -2 -8 l -2 -6 l -6 -6 l -6 -2 l -8 -2 m 2 -8 l 8 -8 l 8 -2 l 6 -2 l 6 -6 l 2 -6 m -8 2 l -6 2 l -6 6 l -2 6 l -2 8 l -8 8 m 6 2 l 8 2 l 8 8 l 2 8 l 2 6 l 6 6',
  -- Fullscreen exit (4 inward corners)
  fs_exit = 'm -8 -4 l -4 -4 l -4 -8 l -2 -8 l -2 -2 l -8 -2 m 2 -8 l 4 -8 l 4 -4 l 8 -4 l 8 -2 l 2 -2 m -8 2 l -2 2 l -2 8 l -4 8 l -4 4 l -8 4 m 2 2 l 8 2 l 8 4 l 4 4 l 4 8 l 2 8',
  -- Window controls (minimize, maximize, restore, close)
  win_min   = 'm -6 0 l 6 0 l 6 2 l -6 2',
  win_max   = 'm -6 -6 l 6 -6 l 6 6 l -6 6 m -4 -4 l -4 4 l 4 4 l 4 -4',
  win_close = 'm -6 -5 l -5 -6 l 0 -1 l 5 -6 l 6 -5 l 1 0 l 6 5 l 5 6 l 0 1 l -5 6 l -6 5 l -1 0',
  -- ApazPlayer bird brand mark (viewBox 0 0 72 64 scaled cleanly)
  bird_wing_top = 'm 5 7 b 20 9 34 17 42 29 l 28 38 b 25 24 13 18 5 7',
  bird_wing_low = 'm 5 27 l 29 36 l 21 44 b 14 40 9 34 5 27',
  bird_body     = 'm 12 57 l 26 36 l 36 30 l 41 23 b 45 17 53 17 57 24 l 67 29 l 55 32 b 51 42 40 49 25 50 l 12 57',
}

-- ---------------------------------------------------------------------------
-- Track Menu Management (Audio & Subtitles)
-- ---------------------------------------------------------------------------
local function build_menu_items(kind)
  local items = {}
  local current_id = (kind == 'audio') and tostring(state.aid or 'auto') or tostring(state.sid or 'no')

  if kind == 'audio' then
    table.insert(items, {
      id = 'auto',
      label = T.auto,
      lang = 'auto',
      enabled = true,
      active = (current_id == 'auto'),
    })
  else
    table.insert(items, {
      id = 'no',
      label = T.off,
      lang = '',
      enabled = false,
      active = (current_id == 'no' or current_id == 'false' or current_id == ''),
    })
  end

  local idx = 0
  for _, tr in ipairs(state.tracks or {}) do
    if tr.type == kind then
      idx = idx + 1
      local parts = {}
      if tr.lang and tr.lang ~= '' then
        table.insert(parts, string.upper(tr.lang))
      else
        table.insert(parts, T.unknown .. ' ' .. tostring(idx))
      end
      if tr.title and tr.title ~= '' then
        table.insert(parts, truncate(tr.title, 26))
      elseif tr.codec and tr.codec ~= '' then
        table.insert(parts, string.upper(tr.codec))
      end
      local is_sel = (tr.selected == true) or (tostring(tr.id) == current_id)
      table.insert(items, {
        id = tostring(tr.id),
        label = table.concat(parts, ' · '),
        lang = tr.lang or '',
        enabled = true,
        active = is_sel,
      })
    end
  end

  return items
end

local function close_menu()
  if not state.menu_kind then return end
  state.menu_kind = nil
  state.menu_items = {}
  state.menu_rect = nil
  for _, key in ipairs({ 'UP', 'DOWN', 'ENTER', 'ESC' }) do
    mp.remove_key_binding('apaz-osc-menu-' .. key)
  end
  touch_activity()
end

local function select_menu_item(item)
  if not item or not state.menu_kind then return end
  local kind = state.menu_kind
  mp.set_property(kind == 'audio' and 'aid' or 'sid', item.id)
  mp.commandv('script-message', 'apaz-track', kind, item.lang or '', item.enabled and 'yes' or 'no')
  close_menu()
end

local function open_menu(kind)
  if state.menu_kind == kind then
    close_menu()
    return
  end
  close_menu()
  state.menu_kind = kind
  state.menu_items = build_menu_items(kind)
  state.menu_selected = 1
  for i, it in ipairs(state.menu_items) do
    if it.active then
      state.menu_selected = i
      break
    end
  end
  mp.add_forced_key_binding('UP', 'apaz-osc-menu-UP', function()
    if #state.menu_items > 0 then
      state.menu_selected = ((state.menu_selected - 2) % #state.menu_items) + 1
      request_render()
    end
  end)
  mp.add_forced_key_binding('DOWN', 'apaz-osc-menu-DOWN', function()
    if #state.menu_items > 0 then
      state.menu_selected = (state.menu_selected % #state.menu_items) + 1
      request_render()
    end
  end)
  mp.add_forced_key_binding('ENTER', 'apaz-osc-menu-ENTER', function()
    select_menu_item(state.menu_items[state.menu_selected])
  end)
  mp.add_forced_key_binding('ESC', 'apaz-osc-menu-ESC', close_menu)
  touch_activity()
end

local function active_track_badge(kind)
  for _, tr in ipairs(state.tracks or {}) do
    if tr.type == kind and tr.selected then
      if tr.lang and tr.lang ~= '' then
        return string.upper(tr.lang:sub(1, 3))
      end
      return tostring(tr.id)
    end
  end
  return nil
end

-- ---------------------------------------------------------------------------
-- Playback Actions & HUD Feedback
-- ---------------------------------------------------------------------------
local function trigger_seek(seconds)
  if is_live_stream() then return end
  mp.commandv('seek', seconds, 'relative')
  local now = mp.get_time()
  if state.seek_hud and now < state.seek_hud.until_t and (state.seek_hud.delta * seconds > 0) then
    state.seek_hud.delta = state.seek_hud.delta + seconds
    state.seek_hud.until_t = now + 0.85
  else
    state.seek_hud = { delta = seconds, start_t = now, until_t = now + 0.85 }
  end
  request_render()
end

local function show_center_hud(icon, text, duration_sec)
  state.center_hud = {
    icon = icon,
    text = text,
    until_t = mp.get_time() + (duration_sec or 0.75),
  }
  request_render()
end

local function toggle_pause()
  local next_pause = not state.paused
  mp.set_property_bool('pause', next_pause)
  show_center_hud(next_pause and 'pause' or 'play', nil, 0.65)
  touch_activity()
end

local function cycle_speed(reset)
  if is_live_stream() then return end
  if reset then
    mp.set_property_number('speed', 1.0)
    show_center_hud('speed', '1.0x', 0.8)
    touch_activity()
    return
  end
  local cur = state.speed or 1.0
  local next_val = SPEEDS[1]
  for i, s in ipairs(SPEEDS) do
    if cur < s - 0.05 then
      next_val = s
      break
    elseif math.abs(cur - s) <= 0.05 then
      next_val = SPEEDS[(i % #SPEEDS) + 1]
      break
    end
  end
  mp.set_property_number('speed', next_val)
  show_center_hud('speed', string.format('%.2gx', next_val), 0.8)
  touch_activity()
end

local function toggle_mute()
  local next_mute = not state.muted
  mp.set_property_bool('mute', next_mute)
  show_center_hud('vol', next_mute and T.muted or string.format('%d%%', math.floor((state.volume or 50) + 0.5)), 0.75)
  touch_activity()
end

local function toggle_format()
  local next_ps = (state.panscan or 0) > 0.5 and 0.0 or 1.0
  mp.set_property_number('panscan', next_ps)
  state.panscan = next_ps
  show_center_hud('speed', next_ps > 0.5 and (T.fill or 'Remplir') or (T.fit or 'Ajuster'), 0.85)
  touch_activity()
end

local function adjust_volume(delta)
  local v = clamp((state.volume or 100) + delta, 0, 100)
  mp.set_property_bool('mute', false)
  mp.set_property_number('volume', v)
  show_center_hud('vol', string.format('%d%%', math.floor(v + 0.5)), 0.8)
  request_render()
end

local function seek_to_mouse_x(vx)
  if is_live_stream() or not state.seek_rect then return end
  local r = state.seek_rect
  local pct = clamp((vx - r.x1) / math.max(1, r.x2 - r.x1), 0, 1)
  local target = pct * state.duration
  mp.commandv('seek', target, 'absolute', 'exact')
  state.time_pos = target
  request_render()
end

local function vol_to_mouse_x(vx)
  if not state.vol_rect then return end
  local r = state.vol_rect
  local pct = clamp((vx - r.x1) / math.max(1, r.x2 - r.x1), 0, 1)
  local v = math.floor(pct * 100 + 0.5)
  mp.set_property_bool('mute', v == 0)
  mp.set_property_number('volume', v)
  state.volume = v
  state.muted = (v == 0)
  request_render()
end

-- ---------------------------------------------------------------------------
-- Render Engine
-- ---------------------------------------------------------------------------
local function render()
  update_virtual_size()
  local lines = {}
  local W, H = state.vw, state.vh
  local alpha = state.vis_alpha
  local now = mp.get_time()
  local live = is_live_stream()

  state.hitboxes = {}
  state.seek_rect = nil
  state.vol_rect = nil
  state.menu_rect = nil
  state.dock_rect = nil
  local active_tip = nil

  local function add_hit(id, x1, y1, x2, y2, on_click, on_rclick)
    table.insert(state.hitboxes, {
      id = id, x1 = x1, y1 = y1, x2 = x2, y2 = y2,
      on_click = on_click, on_rclick = on_rclick,
    })
  end

  -- Determine hover target before drawing
  local hover_id = nil
  if alpha > 0.05 and state.mouse_in_window then
    -- Check menu first if open
    if state.menu_kind then
      -- Will be resolved after menu coords are known below
    end
  end

  -- 1. Main OSC (Top bar + Bottom bar) when visible
  if alpha > 0.01 then
    -- Top subtle gradient scrim (6 steps)
    local top_h = 84
    for i = 0, 5 do
      local y1 = (top_h / 6) * i
      local y2 = (top_h / 6) * (i + 1) + 0.5
      local step_op = (1 - i / 6) * 0.68 * alpha
      table.insert(lines, draw_round_rect(0, y1, W, y2, 0, C.black, step_op))
    end

    -- Bottom cinematic gradient scrim (8 steps)
    local bot_h = 176
    local bot_start = H - bot_h
    for i = 0, 7 do
      local y1 = bot_start + (bot_h / 8) * i
      local y2 = bot_start + (bot_h / 8) * (i + 1) + 0.5
      local t = (i + 1) / 8
      local step_op = (t * t) * 0.72 * alpha
      table.insert(lines, draw_round_rect(0, y1, W, y2, 0, C.black, step_op))
    end

    -- Cohesive ApazPlayer Glass Cinema Dock at the bottom
    local dock_mx = 24
    local dock_y1 = live and (H - 82) or (H - 130)
    local dock_y2 = H - 14
    state.dock_rect = { x1 = dock_mx, y1 = dock_y1, x2 = W - dock_mx, y2 = dock_y2 }
    table.insert(lines, draw_round_rect(dock_mx, dock_y1, W - dock_mx, dock_y2, 18, C.bg_panel, 0.86 * alpha, C.border, 1.1, 0.72 * alpha))
    -- Subtle cyan top accent sheen on the cinema dock
    table.insert(lines, draw_round_rect(dock_mx + 24, dock_y1 + 0.5, W - dock_mx - 24, dock_y1 + 2.2, 1, C.accent, 0.34 * alpha))

    -- Top bar content: ApazPlayer Bird Logo + Brand + Movie Title
    local pad_x = 38
    local top_cy = 34
    -- Draw crisp 3-layer ApazPlayer bird icon (scaled to ~28x25px)
    local logo_x, logo_y = 26, 20
    table.insert(lines, draw_vector(logo_x, logo_y, ICONS.bird_wing_top, C.wing_light, 0.96 * alpha, 40))
    table.insert(lines, draw_vector(logo_x, logo_y, ICONS.bird_wing_low, C.wing_deep, 0.96 * alpha, 40))
    table.insert(lines, draw_vector(logo_x, logo_y, ICONS.bird_body, C.accent, 0.98 * alpha, 40))

    table.insert(lines, draw_text(62, top_cy, 4, 15.5, 'ApazPlayer', C.accent_soft, 0.95 * alpha, true, true))

    local title_str = truncate(state.title, math.floor((W - 460) / 10.5))
    if title_str ~= '' then
      table.insert(lines, draw_text(152, top_cy, 4, 15.5, '·', C.border, 0.9 * alpha, true, false))
      table.insert(lines, draw_text(168, top_cy, 4, 17, title_str, C.white, 0.96 * alpha, true, true))
    end

    -- Top-right window controls: Close, Maximize/Restore, Minimize
    local wx = W - 24
    local function draw_win_btn(id, cx, cy, icon_key, is_close, tip, on_click)
      local r = 16
      local rect = { x1 = cx - r, y1 = cy - r, x2 = cx + r, y2 = cy + r }
      local hov = state.mouse_in_window and point_in_rect(state.mx, state.my, rect)
      if hov then
        if tip then active_tip = { text = tip, cx = cx, cy = cy + 34 } end
        local bg = is_close and C.live_red or C.white
        local op = is_close and (0.88 * alpha) or (0.18 * alpha)
        table.insert(lines, draw_circle(cx, cy, r, bg, op))
      else
        table.insert(lines, draw_circle(cx, cy, r, C.bg_panel, 0.55 * alpha, C.border, 0.8))
      end
      table.insert(lines, draw_vector(cx, cy, ICONS[icon_key], C.white, (hov and 1.0 or 0.88) * alpha, 82))
      add_hit(id, rect.x1, rect.y1, rect.x2, rect.y2, on_click)
    end

    wx = wx - 16
    draw_win_btn('win_close', wx, top_cy, 'win_close', true, T.tip_close, function() mp.command('quit') end)
    wx = wx - 40
    if not state.fullscreen then
      draw_win_btn('win_max', wx, top_cy, 'win_max', false, T.tip_max, function()
        mp.command('cycle window-maximized')
        touch_activity()
      end)
      wx = wx - 40
      draw_win_btn('win_min', wx, top_cy, 'win_min', false, T.tip_min, function()
        mp.set_property_bool('window-minimized', true)
      end)
      wx = wx - 32
    else
      wx = wx - 8
    end

    -- Top-right: LIVE badge OR Clock + Ends-at time (left of window buttons)
    if live then
      local badge_w = 104
      local bx2 = wx
      local bx1 = bx2 - badge_w
      local by1, by2 = top_cy - 13, top_cy + 13
      table.insert(lines, draw_round_rect(bx1, by1, bx2, by2, 13, C.bg_panel, 0.78 * alpha, C.live_red, 1.2, 0.7 * alpha))
      table.insert(lines, draw_circle(bx1 + 15, top_cy, 4, C.live_red, alpha))
      table.insert(lines, draw_text(bx1 + 26, top_cy, 4, 12.5, T.live, C.white, 0.96 * alpha, true, false))
    else
      local clock_str = os.date('%H:%M')
      local right_x = wx
      if state.duration > 0 and state.time_pos >= 0 then
        local rem = math.max(0, (state.duration - state.time_pos) / math.max(0.25, state.speed or 1))
        local ends_str = string.format(T.ends_at, os.date('%H:%M', os.time() + math.floor(rem)))
        table.insert(lines, draw_text(right_x, top_cy, 6, 14, clock_str .. '  ·  ' .. ends_str, C.muted, 0.92 * alpha, false, true))
      else
        table.insert(lines, draw_text(right_x, top_cy, 6, 14, clock_str, C.muted, 0.92 * alpha, false, true))
      end
    end

    -- -----------------------------------------------------------------------
    -- Seekbar (only for VOD / seekable media)
    -- -----------------------------------------------------------------------
    local bar_y = H - 108
    if not live and state.duration > 0 then
      local sx1, sx2 = pad_x + 6, W - pad_x - 6
      local hit_rect = { x1 = sx1, y1 = bar_y - 14, x2 = sx2, y2 = bar_y + 14 }
      state.seek_rect = hit_rect

      local seek_hover = state.dragging_seek or (state.mouse_in_window and point_in_rect(state.mx, state.my, hit_rect))
      local track_h = seek_hover and 8 or 5
      local ty1 = bar_y - track_h / 2
      local ty2 = bar_y + track_h / 2
      local radius = track_h / 2

      -- Base track
      table.insert(lines, draw_round_rect(sx1, ty1, sx2, ty2, radius, C.track_bg, 0.22 * alpha))

      -- Buffered / cached range
      if state.cache_end and state.cache_end > state.time_pos then
        local buf_pct = clamp(state.cache_end / state.duration, 0, 1)
        local bx2 = sx1 + (sx2 - sx1) * buf_pct
        if bx2 > sx1 + 2 then
          table.insert(lines, draw_round_rect(sx1, ty1, bx2, ty2, radius, C.accent_soft, 0.32 * alpha))
        end
      end

      -- Played progress
      local prog_pct = clamp((state.time_pos or 0) / state.duration, 0, 1)
      local px = sx1 + (sx2 - sx1) * prog_pct
      if px > sx1 + 1 then
        table.insert(lines, draw_round_rect(sx1, ty1, px, ty2, radius, C.accent, 0.96 * alpha))
      end

      -- Hover preview highlight + tooltip pill
      if seek_hover then
        local hx = clamp(state.mx, sx1, sx2)
        local hover_pct = clamp((hx - sx1) / math.max(1, sx2 - sx1), 0, 1)
        local hover_time = hover_pct * state.duration

        -- Subtle highlight from current pos to hover pos
        if hx > px then
          table.insert(lines, draw_round_rect(px, ty1, hx, ty2, radius, C.white, 0.28 * alpha))
        end

        -- Glowing thumb at current position
        table.insert(lines, draw_circle(px, bar_y, 10, C.accent, 0.30 * alpha))
        table.insert(lines, draw_circle(px, bar_y, 6.5, C.white, alpha))

        -- Floating timecode tooltip
        local tip_text = format_time(hover_time)
        local tip_w = (#tip_text > 5) and 82 or 66
        local tip_h = 28
        local tx = clamp(hx, sx1 + tip_w / 2, sx2 - tip_w / 2)
        local ty = bar_y - 34
        table.insert(lines, draw_round_rect(tx - tip_w / 2, ty - tip_h / 2, tx + tip_w / 2, ty + tip_h / 2, 8, C.bg_panel, 0.92 * alpha, C.border, 1, 0.8 * alpha))
        table.insert(lines, draw_text(tx, ty, 5, 14, tip_text, C.white, alpha, true, false))
      else
        -- Subtle small knob at rest
        table.insert(lines, draw_circle(px, bar_y, 4.5, C.white, 0.95 * alpha))
      end

      -- Timecodes directly below seekbar corners
      local time_y = bar_y + 14
      table.insert(lines, draw_text(sx1, time_y, 7, 13.5, format_time(state.time_pos), C.white, 0.92 * alpha, true, true))

      local right_label = state.show_remaining
        and ('-' .. format_time(math.max(0, state.duration - state.time_pos)))
        or format_time(state.duration)
      local rem_rect = { x1 = sx2 - 90, y1 = time_y - 4, x2 = sx2, y2 = time_y + 20 }
      local rem_hover = point_in_rect(state.mx, state.my, rem_rect)
      table.insert(lines, draw_text(sx2, time_y, 9, 13.5, right_label, rem_hover and C.white or C.muted, 0.92 * alpha, false, true))
      add_hit('time_toggle', rem_rect.x1, rem_rect.y1, rem_rect.x2, rem_rect.y2, function()
        state.show_remaining = not state.show_remaining
        request_render()
      end)
    end

    -- -----------------------------------------------------------------------
    -- Bottom Control Row
    -- -----------------------------------------------------------------------
    local ctrl_y = H - 46

    local function draw_icon_btn(id, cx, cy, size, icon_key, opts)
      opts = opts or {}
      local r = size / 2
      local rect = { x1 = cx - r, y1 = cy - r, x2 = cx + r, y2 = cy + r }
      local hov = state.mouse_in_window and point_in_rect(state.mx, state.my, rect)
      if hov then
        hover_id = id
        if opts.tip and not state.menu_kind then active_tip = { text = opts.tip, cx = cx, cy = dock_y1 - 20 } end
      end

      if opts.primary then
        local bg = hov and C.accent_soft or C.accent
        table.insert(lines, draw_circle(cx, cy, r, bg, 0.96 * alpha))
        local ox = (icon_key == 'play') and 1.5 or 0
        table.insert(lines, draw_vector(cx + ox, cy, ICONS[icon_key], C.bg_panel, alpha, opts.scale or 85))
      else
        if hov or opts.active then
          local bg = opts.active and C.bg_hover or C.white
          local op = opts.active and (0.90 * alpha) or (0.16 * alpha)
          local bc = opts.active and C.accent or nil
          table.insert(lines, draw_circle(cx, cy, r, bg, op, bc, opts.active and 1.2 or 0))
        end
        local ic_col = (opts.active or hov) and C.white or (opts.dim and C.dim or C.white)
        local ic_op = (opts.active or hov) and alpha or (opts.dim and (0.55 * alpha) or (0.88 * alpha))
        local iy = opts.sub_label and (cy - 4) or cy
        table.insert(lines, draw_vector(cx, iy, ICONS[icon_key], ic_col, ic_op, opts.scale or 92))
      end

      if opts.sub_label then
        table.insert(lines, draw_text(cx, cy + 13, 5, 11, opts.sub_label, hov and C.accent_soft or C.muted, 0.94 * alpha, true, false))
      end

      add_hit(id, rect.x1, rect.y1, rect.x2, rect.y2, opts.on_click, opts.on_rclick)
    end

    local function draw_pill_btn(id, x1, cy, w, h, label, icon_key, opts)
      opts = opts or {}
      local y1, y2 = cy - h / 2, cy + h / 2
      local x2 = x1 + w
      local rect = { x1 = x1, y1 = y1, x2 = x2, y2 = y2 }
      local hov = state.mouse_in_window and point_in_rect(state.mx, state.my, rect)
      if hov then
        hover_id = id
        if opts.tip and not state.menu_kind then active_tip = { text = opts.tip, cx = (x1 + x2) / 2, cy = dock_y1 - 20 } end
      end

      local bg_col = opts.active and C.bg_hover or (hov and C.white or C.bg_panel)
      local bg_op = opts.active and (0.92 * alpha) or (hov and (0.20 * alpha) or (0.55 * alpha))
      local bord_col = opts.active and C.accent or (hov and C.accent_soft or C.border)
      local bord_op = (opts.active or hov) and (0.85 * alpha) or (0.45 * alpha)
      table.insert(lines, draw_round_rect(x1, y1, x2, y2, h / 2, bg_col, bg_op, bord_col, 1.1, bord_op))

      if icon_key then
        table.insert(lines, draw_vector(x1 + 17, cy, ICONS[icon_key], (opts.active or hov) and C.accent_soft or C.white, 0.94 * alpha, 78))
        table.insert(lines, draw_text(x1 + 31, cy, 4, 13, label, C.white, 0.95 * alpha, true, false))
      else
        table.insert(lines, draw_text((x1 + x2) / 2, cy, 5, 13, label, (opts.active or hov) and C.accent_soft or C.white, 0.95 * alpha, true, false))
      end

      add_hit(id, x1, y1, x2, y2, opts.on_click, opts.on_rclick)
    end

    -- Left controls: Play/Pause, -10s, +10s, Volume icon + slider + %
    local lx = pad_x + 21
    draw_icon_btn('play', lx, ctrl_y, 42, (state.paused or state.eof) and 'play' or 'pause', {
      primary = true,
      scale = 82,
      tip = T.tip_play,
      on_click = toggle_pause,
    })
    lx = lx + 50

    if not live then
      draw_icon_btn('rw10', lx, ctrl_y, 40, 'rw', {
        scale = 76,
        sub_label = '-10s',
        tip = T.tip_rw,
        on_click = function() trigger_seek(-10) end,
        on_rclick = function() trigger_seek(-30) end,
      })
      lx = lx + 48

      draw_icon_btn('ff10', lx, ctrl_y, 40, 'ff', {
        scale = 76,
        sub_label = '+10s',
        tip = T.tip_ff,
        on_click = function() trigger_seek(10) end,
        on_rclick = function() trigger_seek(30) end,
      })
      lx = lx + 52
    end

    -- Volume mute toggle + sleek inline slider + percentage label
    local vol_icon = (state.muted or state.volume <= 0) and 'vol_mute' or (state.volume < 50 and 'vol_low' or 'vol_high')
    draw_icon_btn('mute', lx, ctrl_y, 36, vol_icon, {
      scale = 86,
      tip = T.tip_mute,
      on_click = toggle_mute,
    })
    lx = lx + 26

    local vx1, vx2 = lx, lx + 86
    local vol_rect = { x1 = vx1, y1 = ctrl_y - 14, x2 = vx2, y2 = ctrl_y + 14 }
    state.vol_rect = vol_rect
    local vol_hov = state.dragging_vol or (state.mouse_in_window and point_in_rect(state.mx, state.my, vol_rect))
    local vh_bar = vol_hov and 6 or 4
    local v_pct = state.muted and 0 or clamp((state.volume or 50) / 100, 0, 1)
    local vpx = vx1 + (vx2 - vx1) * v_pct
    table.insert(lines, draw_round_rect(vx1, ctrl_y - vh_bar / 2, vx2, ctrl_y + vh_bar / 2, vh_bar / 2, C.track_bg, 0.24 * alpha))
    if vpx > vx1 + 1 then
      table.insert(lines, draw_round_rect(vx1, ctrl_y - vh_bar / 2, vpx, ctrl_y + vh_bar / 2, vh_bar / 2, C.accent, 0.94 * alpha))
    end
    table.insert(lines, draw_circle(vpx, ctrl_y, vol_hov and 6 or 4.5, C.white, alpha))
    local vol_lbl = state.muted and T.muted or string.format('%d%%', math.floor((state.volume or 50) + 0.5))
    table.insert(lines, draw_text(vx2 + 12, ctrl_y, 4, 12.5, vol_lbl, vol_hov and C.white or C.muted, (vol_hov and 0.96 or 0.78) * alpha, vol_hov, false))

    -- Right controls (built right-to-left): Fullscreen, Next, Subtitles, Audio, Format, Speed
    local rx = W - pad_x

    -- Fullscreen
    rx = rx - 19
    draw_icon_btn('fullscreen', rx, ctrl_y, 38, state.fullscreen and 'fs_exit' or 'fs_enter', {
      scale = 88,
      tip = T.tip_fs,
      on_click = function()
        mp.command('cycle fullscreen')
        touch_activity()
      end,
    })
    rx = rx - 28

    -- Next Episode (only for series with a next episode)
    if opt_has_next then
      local nw = 90
      rx = rx - nw
      draw_pill_btn('next', rx, ctrl_y, nw, 32, T.next_ep, 'next', {
        tip = T.tip_next,
        on_click = function() mp.commandv('script-message', 'apaz-next') end,
      })
      rx = rx - 10
    end

    -- Subtitles button
    local sub_badge = active_track_badge('sub')
    local sub_label = sub_badge or 'CC'
    local sub_w = 64
    rx = rx - sub_w
    local sub_anchor_x = rx + sub_w / 2
    draw_pill_btn('sub', rx, ctrl_y, sub_w, 32, sub_label, 'sub', {
      active = (state.menu_kind == 'sub') or (sub_badge ~= nil),
      tip = T.tip_sub,
      on_click = function() open_menu('sub') end,
    })
    rx = rx - 10

    -- Audio button
    local aud_badge = active_track_badge('audio')
    local aud_label = aud_badge or T.audio
    local aud_w = math.max(68, 38 + #aud_label * 8)
    rx = rx - aud_w
    local aud_anchor_x = rx + aud_w / 2
    draw_pill_btn('audio', rx, ctrl_y, aud_w, 32, aud_label, 'audio', {
      active = (state.menu_kind == 'audio'),
      tip = T.tip_audio,
      on_click = function() open_menu('audio') end,
    })
    rx = rx - 10

    -- Format (Fit / Fill) pill
    local is_fill = (state.panscan or 0) > 0.5
    local fmt_label = is_fill and (T.fit or 'Ajuster') or (T.fill or 'Remplir')
    local fmt_w = math.max(68, 24 + #fmt_label * 7.5)
    rx = rx - fmt_w
    draw_pill_btn('format', rx, ctrl_y, fmt_w, 32, fmt_label, nil, {
      active = is_fill,
      tip = T.tip_format,
      on_click = toggle_format,
    })
    rx = rx - 10

    -- Playback speed pill (VOD only)
    if not live then
      local sp_label = string.format('%.2gx', state.speed or 1.0)
      local sp_w = 54
      rx = rx - sp_w
      draw_pill_btn('speed', rx, ctrl_y, sp_w, 32, sp_label, nil, {
        active = math.abs((state.speed or 1.0) - 1.0) > 0.05,
        tip = T.tip_speed,
        on_click = function() cycle_speed(false) end,
        on_rclick = function() cycle_speed(true) end,
      })
    end

    -- Hover tooltip pill (clean, unobtrusive discovery for shortcuts & right-click)
    if active_tip and active_tip.text and active_tip.text ~= '' then
      local tw = math.max(74, #active_tip.text * 7.4 + 22)
      local th = 26
      local tx = clamp(active_tip.cx, 24 + tw / 2, W - 24 - tw / 2)
      local ty = active_tip.cy
      table.insert(lines, draw_round_rect(tx - tw / 2, ty - th / 2, tx + tw / 2, ty + th / 2, 8, C.bg_panel, 0.94 * alpha, C.border, 1, 0.85 * alpha))
      table.insert(lines, draw_text(tx, ty, 5, 12.5, active_tip.text, C.accent_soft, alpha, false, false))
    end

    -- -----------------------------------------------------------------------
    -- Interactive Popover Menu (Audio / Subtitles)
    -- -----------------------------------------------------------------------
    if state.menu_kind then
      local items = state.menu_items
      local row_h = 34
      local header_h = 38
      local pad_m = 10
      local max_rows = math.min(#items, 9)
      local menu_w = 276
      local menu_h = header_h + math.max(1, max_rows) * row_h + pad_m
      local anchor_x = (state.menu_kind == 'sub') and sub_anchor_x or aud_anchor_x
      local mx1 = clamp(anchor_x - menu_w / 2, pad_x, W - pad_x - menu_w)
      local my2 = H - 138
      local my1 = my2 - menu_h

      state.menu_rect = { x1 = mx1, y1 = my1, x2 = mx1 + menu_w, y2 = my2 }

      -- Panel backdrop
      table.insert(lines, draw_round_rect(mx1, my1, mx1 + menu_w, my2, 14, C.bg_panel, 0.95 * alpha, C.border, 1.2, 0.85 * alpha))

      -- Header
      local heading = (state.menu_kind == 'audio') and T.audio or T.subtitles
      table.insert(lines, draw_text(mx1 + 16, my1 + 19, 4, 14, heading, C.accent_soft, alpha, true, false))
      table.insert(lines, draw_round_rect(mx1 + 12, my1 + header_h - 1, mx1 + menu_w - 12, my1 + header_h, 0, C.border, 0.55 * alpha))

      if #items == 0 then
        table.insert(lines, draw_text(mx1 + 16, my1 + header_h + 18, 4, 13, T.no_tracks, C.muted, 0.85 * alpha, false, false))
      else
        for i = 1, max_rows do
          local item = items[i]
          local iy1 = my1 + header_h + (i - 1) * row_h + 3
          local iy2 = iy1 + row_h - 4
          local r_item = { x1 = mx1 + 8, y1 = iy1, x2 = mx1 + menu_w - 8, y2 = iy2 }
          local is_hov = state.mouse_in_window and point_in_rect(state.mx, state.my, r_item)
          local is_sel = (i == state.menu_selected) or is_hov

          if is_sel then
            table.insert(lines, draw_round_rect(r_item.x1, r_item.y1, r_item.x2, r_item.y2, 8, C.bg_hover, 0.95 * alpha, item.active and C.accent or nil, item.active and 1 or 0))
          end

          -- Active indicator dot
          local cy_row = (iy1 + iy2) / 2
          if item.active then
            table.insert(lines, draw_circle(mx1 + 22, cy_row, 4, C.accent, alpha))
          else
            table.insert(lines, draw_circle(mx1 + 22, cy_row, 3.5, C.border, 0.45 * alpha))
          end

          local col = item.active and C.accent_soft or (is_sel and C.white or C.muted)
          table.insert(lines, draw_text(mx1 + 36, cy_row, 4, 13.5, truncate(item.label, 28), col, 0.96 * alpha, item.active, false))

          add_hit('menu_item_' .. i, r_item.x1, r_item.y1, r_item.x2, r_item.y2, function()
            select_menu_item(item)
          end)
        end
      end
    end
  end

  -- 2. Transient Seek HUD (-10s / +10s accumulating pill on left/right)
  if state.seek_hud then
    local rem = state.seek_hud.until_t - now
    if rem > 0 then
      local op = clamp(rem / 0.25, 0, 1)
      local forward = state.seek_hud.delta >= 0
      local cx = forward and (W * 0.76) or (W * 0.24)
      local cy = H * 0.48
      local pw, ph = 118, 52
      local label = string.format('%s%ds', forward and '+' or '', math.floor(state.seek_hud.delta))
      table.insert(lines, draw_round_rect(cx - pw / 2, cy - ph / 2, cx + pw / 2, cy + ph / 2, 26, C.bg_panel, 0.84 * op, C.accent, 1.2, 0.7 * op))
      table.insert(lines, draw_vector(cx - 28, cy, ICONS[forward and 'ff' or 'rw'], C.accent_soft, op, 95))
      table.insert(lines, draw_text(cx + 14, cy, 5, 19, label, C.white, op, true, false))
    else
      state.seek_hud = nil
    end
  end

  -- 3. Transient Center HUD (Play / Pause / Volume / Speed)
  if state.center_hud then
    local rem = state.center_hud.until_t - now
    if rem > 0 then
      local op = clamp(rem / 0.22, 0, 1)
      local cx, cy = W / 2, H * 0.46
      if state.center_hud.text then
        local pw, ph = 114, 46
        table.insert(lines, draw_round_rect(cx - pw / 2, cy - ph / 2, cx + pw / 2, cy + ph / 2, 23, C.bg_panel, 0.84 * op, C.border, 1.2, 0.75 * op))
        table.insert(lines, draw_text(cx, cy, 5, 18, state.center_hud.text, C.white, op, true, false))
      else
        table.insert(lines, draw_circle(cx, cy, 36, C.bg_panel, 0.78 * op, C.accent, 1.4))
        table.insert(lines, draw_vector(cx, cy, ICONS[state.center_hud.icon], C.white, op, 145))
      end
    else
      state.center_hud = nil
    end
  end

  -- 4. Buffering Indicator (only when actually stalled on network cache)
  if state.buffering and not state.paused then
    local dots = string.rep('.', (math.floor(now * 3) % 3) + 1)
    local cx, cy = W / 2, H * 0.46
    local pw, ph = 146, 42
    table.insert(lines, draw_round_rect(cx - pw / 2, cy - ph / 2, cx + pw / 2, cy + ph / 2, 21, C.bg_panel, 0.86, C.accent, 1.2, 0.75))
    table.insert(lines, draw_text(cx, cy, 5, 15, T.buffering .. dots, C.accent_soft, 0.96, true, false))
  end

  overlay.res_x = W
  overlay.res_y = H
  overlay.data = table.concat(lines, '\n')
  overlay:update()
  dirty = false
end

-- ---------------------------------------------------------------------------
-- Animation & Auto-hide Loop (30fps only while animating/active)
-- ---------------------------------------------------------------------------
local last_tick = mp.get_time()

mp.add_periodic_timer(1 / 30, function()
  local now = mp.get_time()
  local dt = math.min(0.1, math.max(0.001, now - last_tick))
  last_tick = now

  -- Decide target visibility
  local keep_visible = state.paused
    or state.eof
    or state.dragging_seek
    or state.dragging_vol
    or (state.menu_kind ~= nil)
    or (state.mouse_in_window and (state.my >= state.vh - 136 or state.my <= 64))

  if keep_visible then
    state.vis_target = 1.0
  elseif (now - state.last_activity) > state.hide_delay then
    state.vis_target = 0.0
  end

  -- Smooth fade interpolation
  if math.abs(state.vis_alpha - state.vis_target) > 0.005 then
    local speed = (state.vis_target > state.vis_alpha) and 10.0 or 5.5
    state.vis_alpha = state.vis_alpha + (state.vis_target - state.vis_alpha) * clamp(dt * speed, 0, 1)
    if math.abs(state.vis_alpha - state.vis_target) <= 0.008 then
      state.vis_alpha = state.vis_target
    end
    dirty = true
  end

  -- Keep rendering while transient HUDs or buffering dots are active
  if state.seek_hud or state.center_hud or (state.buffering and not state.paused) then
    dirty = true
  end

  if dirty then
    render()
  end
end)

-- ---------------------------------------------------------------------------
-- Mouse & Keyboard Handling
-- ---------------------------------------------------------------------------
local on_mbtn_left

local function is_over_interactive(vx, vy)
  if state.dragging_seek or state.dragging_vol or state.menu_kind ~= nil then return true end
  if state.vis_alpha <= 0.1 then return false end
  if point_in_rect(vx, vy, state.dock_rect) or point_in_rect(vx, vy, state.seek_rect) or point_in_rect(vx, vy, state.vol_rect) then return true end
  for i = #state.hitboxes, 1, -1 do
    if point_in_rect(vx, vy, state.hitboxes[i]) then return true end
  end
  return false
end

local function sync_mbtn_capture()
  local want = is_over_interactive(state.mx, state.my)
  if want == state.mbtn_captured then return end
  state.mbtn_captured = want
  if want then
    mp.add_forced_key_binding('MBTN_LEFT', 'apaz-osc-left', on_mbtn_left, { complex = true })
  else
    mp.remove_key_binding('apaz-osc-left')
  end
end

local function on_mouse_move()
  local mx, my = mp.get_mouse_pos()
  if not mx or not my then return end
  local vx, vy = mouse_to_virtual(mx, my)
  if math.abs(vx - state.mx) > 0.5 or math.abs(vy - state.my) > 0.5 then
    state.mx, state.my = vx, vy
    state.mouse_in_window = true
    if state.dragging_seek then
      seek_to_mouse_x(vx)
    elseif state.dragging_vol then
      vol_to_mouse_x(vx)
    end
    sync_mbtn_capture()
    touch_activity()
  end
end

on_mbtn_left = function(tbl)
  local event = tbl and tbl.event or 'down'
  local mx, my = mp.get_mouse_pos()
  if mx and my then
    state.mx, state.my = mouse_to_virtual(mx, my)
    state.mouse_in_window = true
  end

  if event == 'up' then
    if state.dragging_seek or state.dragging_vol then
      state.dragging_seek = false
      state.dragging_vol = false
      touch_activity()
    end
    return
  end

  -- Down event
  if state.vis_alpha > 0.1 then
    -- Check seekbar
    if point_in_rect(state.mx, state.my, state.seek_rect) then
      state.dragging_seek = true
      seek_to_mouse_x(state.mx)
      touch_activity()
      return
    end
    -- Check volume slider
    if point_in_rect(state.mx, state.my, state.vol_rect) then
      state.dragging_vol = true
      vol_to_mouse_x(state.mx)
      touch_activity()
      return
    end
    -- Check hitboxes (reverse order so popover menu items take precedence)
    for i = #state.hitboxes, 1, -1 do
      local hb = state.hitboxes[i]
      if point_in_rect(state.mx, state.my, hb) then
        if hb.on_click then hb.on_click() end
        return
      end
    end
    -- Consume empty clicks on the glass dock background so they never accidentally pause playback
    if point_in_rect(state.mx, state.my, state.dock_rect) then
      touch_activity()
      return
    end
  end

  -- Clicking outside an open popover menu closes it
  if state.menu_kind and not point_in_rect(state.mx, state.my, state.menu_rect) then
    close_menu()
    sync_mbtn_capture()
    return
  end

  -- Click on video surface: single click toggles play/pause, double click toggles fullscreen
  local now = mp.get_time()
  if (now - state.last_video_click) < 0.28 then
    state.last_video_click = 0
    if state.click_timer then
      state.click_timer:kill()
      state.click_timer = nil
    end
    mp.command('cycle fullscreen')
    touch_activity()
  else
    state.last_video_click = now
    if state.click_timer then state.click_timer:kill() end
    state.click_timer = mp.add_timeout(0.24, function()
      state.click_timer = nil
      toggle_pause()
    end)
  end
end

local function on_mbtn_right()
  local mx, my = mp.get_mouse_pos()
  if mx and my then
    state.mx, state.my = mouse_to_virtual(mx, my)
  end
  if state.vis_alpha > 0.1 then
    for i = #state.hitboxes, 1, -1 do
      local hb = state.hitboxes[i]
      if point_in_rect(state.mx, state.my, hb) then
        if hb.on_rclick then hb.on_rclick() end
        return
      end
    end
  end
  toggle_pause()
end

local function on_wheel(dir)
  if state.vis_alpha > 0.1 and point_in_rect(state.mx, state.my, state.seek_rect) then
    trigger_seek(dir > 0 and 10 or -10)
  else
    adjust_volume(dir > 0 and 5 or -5)
  end
end

-- Bind mouse & ergonomic keyboard controls
-- Note: MBTN_LEFT is dynamically captured only over interactive controls so
-- dragging the top bar or video area moves the frameless window natively!
mp.add_forced_key_binding('mouse_move', 'apaz-osc-mouse-move', on_mouse_move)
mp.add_forced_key_binding('mouse_leave', 'apaz-osc-mouse-leave', function()
  state.mouse_in_window = false
  state.dragging_seek = false
  state.dragging_vol = false
  sync_mbtn_capture()
  request_render()
end)
mp.add_forced_key_binding('MBTN_RIGHT', 'apaz-osc-right', on_mbtn_right)
mp.add_forced_key_binding('WHEEL_UP', 'apaz-osc-wheel-up', function() on_wheel(1) end)
mp.add_forced_key_binding('WHEEL_DOWN', 'apaz-osc-wheel-down', function() on_wheel(-1) end)

mp.add_key_binding('SPACE', 'apaz-osc-space', toggle_pause)
mp.add_key_binding('RIGHT', 'apaz-osc-seek-fwd', function() trigger_seek(10) end, { repeatable = true })
mp.add_key_binding('LEFT', 'apaz-osc-seek-bwd', function() trigger_seek(-10) end, { repeatable = true })
mp.add_key_binding('Shift+RIGHT', 'apaz-osc-seek-fwd-big', function() trigger_seek(30) end, { repeatable = true })
mp.add_key_binding('Shift+LEFT', 'apaz-osc-seek-bwd-big', function() trigger_seek(-30) end, { repeatable = true })
mp.add_key_binding('UP', 'apaz-osc-vol-up', function() adjust_volume(5) end, { repeatable = true })
mp.add_key_binding('DOWN', 'apaz-osc-vol-down', function() adjust_volume(-5) end, { repeatable = true })
mp.add_key_binding('a', 'apaz-osc-audio', function() open_menu('audio') end)
mp.add_key_binding('s', 'apaz-osc-sub', function() open_menu('sub') end)
mp.add_key_binding('n', 'apaz-osc-next', function() mp.commandv('script-message', 'apaz-next') end)
mp.add_key_binding('m', 'apaz-osc-mute', toggle_mute)
mp.add_key_binding('c', 'apaz-osc-format', toggle_format)
mp.add_key_binding('HOME', 'apaz-osc-restart', function() if not is_live_stream() then mp.commandv('seek', 0, 'absolute'); show_center_hud('play', '00:00', 0.75) end end)

-- ---------------------------------------------------------------------------
-- Property Observers
-- ---------------------------------------------------------------------------
mp.observe_property('media-title', 'string', function(_, v) state.title = v or ''; request_render() end)
mp.observe_property('pause', 'bool', function(_, v)
  state.paused = (v == true)
  if state.paused then touch_activity() else request_render() end
end)
mp.observe_property('eof-reached', 'bool', function(_, v) state.eof = (v == true); request_render() end)
mp.observe_property('paused-for-cache', 'bool', function(_, v) state.buffering = (v == true); request_render() end)
mp.observe_property('time-pos', 'number', function(_, v)
  if not state.dragging_seek and v then
    state.time_pos = v
    request_render()
  end
end)
mp.observe_property('duration', 'number', function(_, v) state.duration = v or 0; request_render() end)
mp.observe_property('demuxer-cache-time', 'number', function(_, v) state.cache_end = v or 0; request_render() end)
mp.observe_property('volume', 'number', function(_, v)
  if not state.dragging_vol and v then
    state.volume = v
    request_render()
  end
end)
mp.observe_property('mute', 'bool', function(_, v) state.muted = (v == true); request_render() end)
mp.observe_property('speed', 'number', function(_, v) state.speed = v or 1.0; request_render() end)
mp.observe_property('fullscreen', 'bool', function(_, v) state.fullscreen = (v == true); request_render() end)
mp.observe_property('panscan', 'number', function(_, v) state.panscan = v or 0.0; request_render() end)
mp.observe_property('track-list', 'native', function(_, v)
  state.tracks = v or {}
  if state.menu_kind then state.menu_items = build_menu_items(state.menu_kind) end
  request_render()
end)
mp.observe_property('aid', 'string', function(_, v) state.aid = v or 'auto'; request_render() end)
mp.observe_property('sid', 'string', function(_, v) state.sid = v or 'no'; request_render() end)
mp.observe_property('osd-dimensions', 'native', function() request_render() end)
