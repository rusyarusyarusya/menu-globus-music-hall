var TONES={
 gold:['#F7C954','#DE9520','Золотистое',1],
 hazy:['#F0BC5E','#D08822','Нефильтрованное',1],
 wheat:['#F8D584','#E3A73C','Пшеничное',1],
 honey:['#E9A63C','#A85E18','Карамельное',1],
 dark:['#7A3714','#2E1207','Тёмное',1],
 stout:['#3A1C0D','#0D0603','Стаут · портер',1],
 cherry:['#C63340','#6C1019','Вишнёвое',1],
 raspberry:['#CE4166','#7A1836','Малиновое',1],
 ruby:['#AE2749','#5A0F26','Гранатовое',1],
 cider:['#F3D47C','#D9A933','Яблочное',1],
 mojito:['#D8E284','#9FB347','Лайм и мята',1],
 orange:['#FFB44F','#E8802A','Цитрус',0],
 cola:['#5A2E18','#1C0B04','Кола',0],
 water:['#CDE9F2','#8CBBCB','Вода',0],
 bubble:['#F4A8CA','#D15E95','Сладкое',0],
 melon:['#EEE99A','#C9BF55','Дыня · банан',0],
 grape:['#9A5C8C','#4E2244','Виноград',0],
 grapefruit:['#EE8367','#C34A30','Грейпфрут',0],
 feijoa:['#AFD07A','#6F9440','Фейхоа',0],
 pear:['#E0DD80','#B3AC44','Груша',0],
 berry:['#B83C5C','#5E1230','Ягоды',0],
 energy:['#F5A93A','#C3610F','Энергетик',0],
 citro:['#F0D16A','#C9A32C','Лимонад',0],
 tea:['#C9E08A','#7E9C3C','Зелёный чай',0],
 coffee:['#7A4A28','#2C170C','Кофе',0],
 tomato:['#E5533D','#9C1F14','Томатный',0],
 tarhun:['#A6DC72','#3F8E3B','Тархун',0],
 kiwi:['#F2858F','#B8364E','Клубника · киви',0],
 peach:['#FFC48A','#EE7A45','Персик · маракуйя',0],
 clear:['#DCE9E5','#8DAFA7','Прозрачное',0],
 amber:['#EBA847','#A85B1C','Янтарное',0],
 cognac:['#D18A40','#713514','Коньяк',0],
 rum:['#CF8D46','#753C19','Ром',0],
 champagne:['#F1DEA1','#B8A057','Игристое',0],
 whitewine:['#E5D99E','#B5A055','Белое вино',0],
 redwine:['#AB3C54','#4E1128','Красное вино',0],
 tonic:['#E4E7AE','#9EAD70','Джин-тоник',0]
};
var uid=0;
function tone(k){return TONES[k]||TONES.gold}

function vessel(toneKey,kind,cls){
  var t=tone(toneKey),id='v'+(++uid),foam=t[3]&&kind==='glass';
  var defs='<defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1">'+
    '<stop offset="0" stop-color="'+t[0]+'"/><stop offset="1" stop-color="'+t[1]+'"/></linearGradient></defs>';
  var body,out;
  if(kind==='bottle'){
    out='M15.2 4.4H24.8V12.4L29.6 20.6V49.4A3.6 3.6 0 0 1 26 53H14A3.6 3.6 0 0 1 10.4 49.4V20.6L15.2 12.4Z';
    body='<path d="M16.4 9.6H23.6V13L28.2 21.2V48.8A2.3 2.3 0 0 1 25.9 51.1H14.1A2.3 2.3 0 0 1 11.8 48.8V21.2L16.4 13Z" fill="url(#'+id+')"/>'+
      '<rect x="14.4" y="2.2" width="11.2" height="4.8" rx="1.7" fill="'+t[1]+'"/>'+
      '<rect x="10.9" y="30" width="18.2" height="12.4" rx="2.4" fill="rgba(243,231,211,.17)"/>'+
      '<rect x="13.6" y="34.4" width="12.8" height="1.8" rx=".9" fill="rgba(243,231,211,.42)"/>'+
      '<rect x="13.6" y="38" width="8.6" height="1.5" rx=".75" fill="rgba(243,231,211,.26)"/>'+
      '<rect x="13.4" y="23" width="2.2" height="24" rx="1.1" fill="rgba(255,255,255,.16)"/>';
  }else if(kind==='shot'){
    out='M9 20h22l-2.5 29a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3Z';
    body='<path d="M10.5 29h19l-1.8 19a2 2 0 0 1-2 2H14.3a2 2 0 0 1-2-2Z" fill="url(#'+id+')"/>'+
      '<path d="M13.5 24 15 45" stroke="rgba(255,255,255,.35)" stroke-width="2.2" stroke-linecap="round"/>'+
      '<path d="M13 48h14" stroke="rgba(255,255,255,.24)" stroke-width="3"/>';
  }else if(kind==='spiritbottle'){
    out='M15 5h10v13l8 7v23a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4V25l8-7Z';
    body='<path d="M16.5 11h7v8l8 7v21a3 3 0 0 1-3 3h-17a3 3 0 0 1-3-3V26l8-7Z" fill="url(#'+id+')"/>'+
      '<rect x="14" y="3" width="12" height="6" rx="1.5" fill="'+t[1]+'"/>'+
      '<rect x="10" y="30" width="20" height="13" rx="2" fill="rgba(243,231,211,.2)"/>'+
      '<path d="M15 34h10m-8 4h6" stroke="rgba(243,231,211,.55)" stroke-width="1.5" stroke-linecap="round"/>';
  }else if(kind==='wine'||kind==='flute'){
    var narrow=kind==='flute';
    out=narrow?'M14 4h12v22a6 6 0 0 1-12 0Z':'M10 5h20l2 16a12 12 0 0 1-24 0Z';
    body='<path d="'+(narrow?'M15.4 12h9.2v14a4.6 4.6 0 0 1-9.2 0Z':'M10.8 15h18.4l1.3 6a10.5 10.5 0 0 1-21 0Z')+'" fill="url(#'+id+')"/>'+
      '<path d="M20 '+(narrow?'32':'34')+'v16m-8 2h16" stroke="rgba(243,231,211,.6)" stroke-width="1.5" stroke-linecap="round"/>'+
      '<path d="M14 9v10" stroke="rgba(255,255,255,.28)" stroke-width="2" stroke-linecap="round"/>';
  }else if(kind==='cocktail'){
    out='M10 11h20l-2.5 38a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3Z';
    body='<path d="M12 23h16l-1.8 25a2 2 0 0 1-2 2h-8.4a2 2 0 0 1-2-2Z" fill="url(#'+id+')"/>'+
      '<path d="m29 4-8 23" stroke="rgba(243,231,211,.65)" stroke-width="2.2" stroke-linecap="round"/>'+
      '<rect x="14" y="20" width="7" height="7" rx="1.6" fill="rgba(255,255,255,.3)" transform="rotate(15 17.5 23.5)"/>'+
      '<circle cx="11" cy="12" r="6" fill="#A8BD65"/><circle cx="11" cy="12" r="4" fill="none" stroke="rgba(243,231,211,.5)"/>';
  }else if(kind==='can'){
    out='M11.8 9.6H28.2V47.4A4.2 4.2 0 0 1 24 51.6H16A4.2 4.2 0 0 1 11.8 47.4Z';
    body='<path d="M13.2 11H26.8V47.2A2.8 2.8 0 0 1 24 50H16A2.8 2.8 0 0 1 13.2 47.2Z" fill="url(#'+id+')"/>'+
      '<ellipse cx="20" cy="9.6" rx="8.2" ry="2.7" fill="rgba(243,231,211,.34)"/>'+
      '<ellipse cx="20" cy="9.3" rx="4.6" ry="1.4" fill="rgba(11,7,4,.45)"/>'+
      '<rect x="14.4" y="25" width="2.2" height="20" rx="1.1" fill="rgba(255,255,255,.18)"/>';
  }else{
    out='M6.6 8H33.4L30.3 50.4A3.3 3.3 0 0 1 27 53.5H13A3.3 3.3 0 0 1 9.7 50.4Z';
    body='<path d="M8.8 '+(foam?'15':'12')+'H31.2L28.5 49.3A2.1 2.1 0 0 1 26.4 51.2H13.6A2.1 2.1 0 0 1 11.5 49.3Z" fill="url(#'+id+')"/>'+
      (foam?'<g fill="#F7EEDC"><circle cx="13.2" cy="11.4" r="4.7"/><circle cx="20" cy="9.2" r="5.6"/><circle cx="26.8" cy="11.4" r="4.7"/><rect x="8.4" y="11" width="23.2" height="5" rx="1.4"/></g>':'')+
      '<rect x="11.6" y="'+(foam?'19':'16')+'" width="2.4" height="26" rx="1.2" fill="rgba(255,255,255,.2)"/>';
  }
  return '<svg class="'+(cls||'')+'" viewBox="0 0 40 56" aria-hidden="true">'+defs+body+
    '<path d="'+out+'" fill="none" stroke="rgba(243,231,211,.34)" stroke-width="1.2"/></svg>';
}

var VESSELS={glass:'glass',cider:'glass',bottle:'bottle',water:'bottle',juice:'bottle',lemonade:'bottle',can:'can',shot:'shot',spiritbottle:'spiritbottle',wine:'wine',flute:'flute',cocktail:'cocktail'};