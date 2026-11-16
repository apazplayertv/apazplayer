-- Menus de pistes, sans exposer les adresses des flux.
local mp = require 'mp'
local en = (mp.get_property_native('options/script-opts', {}) or {})['apaz-lang'] == 'en'
mp.msg.verbose('apaz menu language: ' .. (en and 'en' or 'fr'))
local T = {audio=en and 'Audio' or 'Audio', sub=en and 'Subtitles' or 'Sous-titres', auto=en and 'Automatic' or 'Automatique', off=en and 'Off' or 'Désactivés', unknown=en and 'Language not set' or 'Langue non renseignée', hint=en and '↑ ↓ Choose · Enter Confirm · Esc Close' or '↑ ↓ Choisir · Entrée Valider · Échap Fermer'}
local active = false
local choices, selected, kind = {}, 1, 'audio'
local function close()
 active = false
 for _,key in ipairs({'UP','DOWN','ENTER','ESC'}) do mp.remove_key_binding('apaz-menu-'..key) end
 mp.osd_message('',0)
end
local function render()
 local text = kind == 'audio' and T.audio or T.sub
 for i,entry in ipairs(choices) do text=text..'\n'..(i==selected and '› ' or '  ')..entry.label end
 mp.osd_message(text..'\n'..T.hint,30)
end
local function menu(value)
 if active then close() end
 kind=value; choices={{id=kind=='audio' and 'auto' or 'no',label=kind=='audio' and T.auto or T.off,lang=kind=='audio' and 'auto' or '',enabled=kind=='audio'}}
 for _,track in ipairs(mp.get_property_native('track-list',{})) do
  if track.type==kind then table.insert(choices,{id=tostring(track.id),label=(track.lang or T.unknown)..(track.title and (' · '..track.title) or ''),lang=track.lang or '',enabled=true}) end
 end
 selected=1;active=true
 mp.add_forced_key_binding('UP','apaz-menu-UP',function() selected=(selected-2)%#choices+1;render() end)
 mp.add_forced_key_binding('DOWN','apaz-menu-DOWN',function() selected=selected%#choices+1;render() end)
 mp.add_forced_key_binding('ENTER','apaz-menu-ENTER',function() local entry=choices[selected];mp.set_property(kind=='audio' and 'aid' or 'sid',entry.id);mp.commandv('script-message','apaz-track',kind,entry.lang,entry.enabled and 'yes' or 'no');close() end)
 mp.add_forced_key_binding('ESC','apaz-menu-ESC',close);render()
end
mp.add_key_binding('a','apaz-audio',function() menu('audio') end)
mp.add_key_binding('s','apaz-subtitles',function() menu('sub') end)
mp.add_key_binding('n','apaz-next',function() mp.commandv('script-message','apaz-next') end)
