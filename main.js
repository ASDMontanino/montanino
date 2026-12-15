/* Dati e interazioni reali. Nessun backend, nessuna dipendenza a pagamento. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const set = (id, value) => { const el = $(id); if (el) el.textContent = value ?? '—'; };
  set('year', new Date().getFullYear());
  if (typeof SITE_DATA === 'undefined') { console.warn('data.js non è stato caricato'); return; }

  const next = SITE_DATA.prossimaPartita || {};
  set('next-home', next.casa || 'MONTANINO');
  set('next-away', next.ospite || 'DA DEFINIRE');
  set('next-date', next.data || 'DA CONFERMARE');
  set('next-competition', next.competizione || 'CAMPIONATO');
  set('next-place', next.campo || 'CAMPO DA CONFERMARE');
  if (next.indirizzoMaps) {
    const a = $('next-maps');
    a.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(next.indirizzoMaps);
    a.hidden = false;
  }

  // Stato rosa: in home mostriamo solo chi è in dubbio, infortunato o indisponibile.
  const availabilityBox = $('availability-compact');
  const availabilityList = $('availability-list');
  if (availabilityBox && availabilityList) {
    const statusLabels = { doubtful: 'IN DUBBIO', injured: 'INFORTUNATO', unavailable: 'INDISPONIBILE' };
    const unavailable = (Array.isArray(SITE_DATA.giocatori) ? SITE_DATA.giocatori : [])
      .filter(player => statusLabels[player.disponibilita]);
    if (unavailable.length) {
      availabilityList.replaceChildren();
      unavailable.forEach(player => {
        const item = document.createElement('li');
        const name = document.createElement('span'); name.className = 'availability-player'; name.textContent = player.nome || 'Giocatore';
        const status = document.createElement('span'); status.className = 'availability-status availability-status--' + player.disponibilita; status.textContent = statusLabels[player.disponibilita];
        item.append(name, status); availabilityList.append(item);
      });
      const count = $('availability-count');
      if (count) count.textContent = String(unavailable.length).padStart(2, '0');
      availabilityBox.hidden = false;
    }
  }

  const last = SITE_DATA.ultimoRisultato || {};
  set('last-home', last.casa || 'MONTANINO');
  set('last-away', last.ospite || 'DA DEFINIRE');
  set('last-date', last.data || 'DA AGGIORNARE');
  set('last-competition', last.competizione || 'RISULTATI');
  set('last-score', `${last.golCasa ?? '—'} : ${last.golOspite ?? '—'}`);
  set('last-status', last.nota || 'RISULTATO IN AGGIORNAMENTO');
  const lastReport = $('last-report-link');
  if (lastReport && last.idPartita) {
    lastReport.href = '#partita-' + encodeURIComponent(last.idPartita);
    lastReport.hidden = false;
  }

  const standings = $('standings');
  const list = Array.isArray(SITE_DATA.classifica) ? SITE_DATA.classifica : [];
  // Si conserva l’ordine ufficiale UISP, anche in caso di pari punti.
  list.forEach((team, i) => {
    const tr = document.createElement('tr');
    if ((team.squadra || '').toLocaleLowerCase('it').includes('montanino')) tr.classList.add('highlight');
    const columns = [String(i+1).padStart(2,'0'), team.squadra, team.giocate, team.punti];
    columns.forEach((value,j) => {
      const td = document.createElement('td'); td.textContent = value ?? '—';
      if (j===1) td.className='team-cell';
      tr.appendChild(td);
    });
    standings.appendChild(tr);
  });

  const formatDate = (iso) => {
    if (!iso) return 'DATA DA DEFINIRE';
    const d = new Date(iso + 'T12:00:00');
    return new Intl.DateTimeFormat('it-IT',{day:'2-digit',month:'short',year:'numeric',timeZone:'Europe/Rome'}).format(d).toUpperCase();
  };
  const calendar = Array.isArray(SITE_DATA.calendario) ? SITE_DATA.calendario : [];

  // ANTEPRIMA GALLERIA HOME — scorrimento continuo con fotografie casuali a rotazione.
  // Tutte le foto provengono dalla stessa galleria Supabase, senza duplicare i dati.
  (function initHomeGallery(){
    const section=$('foto'),rail=$('home-gallery-track');
    if(!section||!rail)return;
    const raw=Array.isArray(SITE_DATA.fotoPartite)?SITE_DATA.fotoPartite:[];
    const safeFile=file=>(/^sb:montanino-[0-9a-f]{32}\.webp$/.test(String(file||''))||(/^[\p{L}\p{N}][\p{L}\p{N} _().-]*\.(?:jpe?g|png|webp|avif)$/iu.test(String(file||''))&&!String(file).includes('..')));
    const matches=new Map(calendar.map(m=>[String(m.id),m]));
    const seen=new Set();
    const pool=raw.filter(p=>{
      if(!p||!p.partita||!matches.has(String(p.partita))||!safeFile(p.file))return false;
      const key=String(p.partita)+'|'+String(p.file).toLowerCase();
      if(seen.has(key))return false;
      seen.add(key);return true;
    }).map(p=>({...p,key:String(p.partita)+'|'+String(p.file).toLowerCase()}));
    if(!pool.length)return;

    // Estrazione casuale a ogni apertura; lasciamo una foto fuori per le successive rotazioni.
    const shuffle=items=>{
      const shuffled=[...items];
      for(let i=shuffled.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
      }
      return shuffled;
    };
    const initialCount=Math.min(10,pool.length>1?pool.length-1:1);
    const selected=shuffle(pool).slice(0,initialCount);
    const failed=new Set();
    section.hidden=false;
    const motion=document.createElement('div');motion.className='home-gallery-marquee';
    const originals=document.createElement('div');originals.className='home-gallery-sequence';
    const duplicates=document.createElement('div');duplicates.className='home-gallery-sequence';
    duplicates.setAttribute('aria-hidden','true');
    motion.append(originals,duplicates);rail.replaceChildren(motion);

    const photoSrc=item=>String(item.file||'').startsWith('sb:') && window.MONTANINO_SUPABASE?.url
      ? window.MONTANINO_SUPABASE.url.replace(/\/$/,'')+'/storage/v1/object/public/montanino-partite/'+encodeURIComponent(item.file.slice(3))
      : 'assets/img/partite/'+encodeURIComponent(item.file);
    const photoInfo=item=>{
      const match=matches.get(String(item.partita));
      const name=match?match.casa+' – '+match.ospite:'PARTITA '+String(item.partita);
      return {name,caption:String(item.didascalia||name),alt:String(item.didascalia||'Foto della partita '+name)};
    };
    const alternative=()=>shuffle(pool.filter(p=>!failed.has(p.key)&&!selected.some(s=>s?.key===p.key)))[0];

    function makeCard(item,slot){
      const info=photoInfo(item);
      const link=document.createElement('a');link.className='home-gallery-card';
      link.dataset.slot=String(slot);
      link.href='galleria.html';
      link.setAttribute('aria-label','Apri tutte le foto: '+info.caption);
      const img=document.createElement('img');
      img.src=photoSrc(item);img.alt=info.alt;
      img.loading='lazy';img.decoding='async';
      const label=document.createElement('span');label.className='home-gallery-card-label';
      const kicker=document.createElement('small');kicker.textContent='MATCH GALLERY';
      const title=document.createElement('strong');title.textContent=info.caption;
      label.append(kicker,title);link.append(img,label);
      img.addEventListener('error',()=>{if(selected[slot]?.key===item.key)missingPhoto(slot,item);},{once:true});
      return link;
    }

    function decorativeCopy(card){
      const copy=card.cloneNode(true);
      copy.removeAttribute('href');copy.removeAttribute('aria-label');
      copy.setAttribute('aria-hidden','true');copy.tabIndex=-1;
      const image=copy.querySelector('img');if(image){image.alt='';image.loading='lazy';}
      return copy;
    }

    function configureLoop(){
      // Replichiamo la sequenza per coprire anche gli schermi larghi senza vuoti.
      const firstBatch=[...originals.children].filter(card=>!card.hasAttribute('aria-hidden'));
      if(!firstBatch.length){section.hidden=true;return;}
      originals.querySelectorAll('[aria-hidden="true"]').forEach(card=>card.remove());
      const minimum=rail.clientWidth+firstBatch[0].getBoundingClientRect().width+22;
      let i=0;
      while(originals.scrollWidth<minimum&&i<40){
        originals.append(decorativeCopy(firstBatch[i%firstBatch.length]));i++;
      }
      duplicates.replaceChildren();
      [...originals.children].forEach(card=>duplicates.append(decorativeCopy(card)));
      const gap=parseFloat(getComputedStyle(motion).columnGap)||14;
      const distance=originals.getBoundingClientRect().width+gap;
      if(distance<=0)return;
      motion.style.setProperty('--home-gallery-distance',(-distance)+'px');
      motion.style.setProperty('--home-gallery-duration',Math.max(24,distance/38).toFixed(1)+'s');
      motion.style.animation='none';
      void motion.offsetWidth;
      motion.style.animation='';
    }

    function missingPhoto(slot,item){
      failed.add(item.key);
      const replacement=alternative();
      if(replacement){
        updateSlot(slot,replacement,false);
      }else{
        selected[slot]=null;
        motion.querySelectorAll('.home-gallery-card[data-slot="'+slot+'"]').forEach(card=>card.remove());
        configureLoop();
      }
    }

    function updateSlot(slot,item,fade=true){
      if(!item||selected[slot]?.key===item.key)return;
      // Precarichiamo prima di toccare gli scatti visibili: niente flash o foto rotte.
      const loader=new Image();
      loader.onload=()=>{
        const cards=[...motion.querySelectorAll('.home-gallery-card[data-slot="'+slot+'"]')];
        if(!cards.length)return;
        const info=photoInfo(item);
        const change=()=>{
          selected[slot]=item;
          cards.forEach(card=>{
            const img=card.querySelector('img');
            img.src=photoSrc(item);
            img.alt=card.hasAttribute('aria-hidden')?'':info.alt;
            const title=card.querySelector('.home-gallery-card-label strong');
            if(title)title.textContent=info.caption;
            if(!card.hasAttribute('aria-hidden'))card.setAttribute('aria-label','Apri tutte le foto: '+info.caption);
            img.classList.remove('is-switching');
          });
        };
        if(fade){
          cards.forEach(card=>card.querySelector('img')?.classList.add('is-switching'));
          window.setTimeout(change,280);
        }else change();
      };
      loader.onerror=()=>{failed.add(item.key);};
      loader.src=photoSrc(item);
    }

    selected.forEach((item,slot)=>originals.append(makeCard(item,slot)));
    requestAnimationFrame(configureLoop);
    if(typeof ResizeObserver!=='undefined'){
      const observer=new ResizeObserver(()=>configureLoop());
      observer.observe(rail);
    }else window.addEventListener('resize',configureLoop,{passive:true});

    // Due fotografie casuali si rinnovano ogni 20 secondi, senza fermare il nastro.
    if(pool.length>1){
      window.setInterval(()=>{
        if(document.hidden||section.hidden)return;
        const slots=shuffle(selected.map((item,slot)=>item?slot:-1).filter(slot=>slot!==-1));
        const reserved=new Set();
        for(const slot of slots.slice(0,Math.min(2,slots.length))){
          const next=shuffle(pool.filter(p=>!failed.has(p.key)&&!reserved.has(p.key)&&!selected.some(s=>s?.key===p.key)))[0];
          if(!next)break;
          reserved.add(next.key);
          updateSlot(slot,next);
        }
      },20000);
    }
  })();

  const calendarNode = $('calendar-list');
  const isPlayed = (m) => Number.isInteger(m.golCasa) && Number.isInteger(m.golOspite);
  const dateLabel = (m) => m.data ? `${formatDate(m.data)}${m.ora ? ' · '+m.ora : ''}` : 'DATA DA DEFINIRE';
  const create = (tag,cls,txt) => {
    const el=document.createElement(tag); if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;
  };
  const addLink = (parent,label,url,cls) => {
    const a=create('a',cls,label); a.href=url;a.target='_blank';a.rel='noopener noreferrer';parent.appendChild(a);return a;
  };
  let calendarFilter='tutte';
  let futureExpanded=false;
  const calendarSearchNode=$('calendar-search');
  const calendarSeasonNode=$('calendar-season-filter');
  const calendarResultNode=$('calendar-result-filter');
  const calendarCountNode=$('calendar-result-count');
  const calendarResetNode=$('calendar-reset-filters');
  const normalizeCalendarText=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('it').trim();
  const seasonFromDate=m=>{
    const match=String(m.data||'').match(/^(\d{4})-(\d{2})-/);
    if(!match)return '';
    const year=Number(match[1]),month=Number(match[2]);
    const startYear=month>=7?year:year-1;
    return startYear+'/'+String((startYear+1)%100).padStart(2,'0');
  };
  const defaultCalendarSeason=calendar.map(seasonFromDate).find(Boolean)||String(SITE_DATA.stagione||SITE_DATA.season||'Stagione non specificata');
  const seasonForMatch=m=>{
    const explicit=m.stagione||m.season||m.campionato;
    if(explicit)return String(explicit).replace(/season|stagione/ig,'').trim();
    return seasonFromDate(m)||defaultCalendarSeason;
  };
  const seasonOptions=[...new Set(calendar.map(seasonForMatch))].sort((a,b)=>b.localeCompare(a,'it',{numeric:true}));
  if(calendarSeasonNode)seasonOptions.forEach(season=>{const option=document.createElement('option');option.value=season;option.textContent=season;calendarSeasonNode.appendChild(option);});
  const opponentForMatch=m=>{
    const home=String(m.casa||''),away=String(m.ospite||'');
    if(normalizeCalendarText(home).includes('montanino'))return away;
    if(normalizeCalendarText(away).includes('montanino'))return home;
    return home+' '+away;
  };
  const resultForMatch=m=>{
    if(!isPlayed(m))return 'programmate';
    const home=Number(m.golCasa),away=Number(m.golOspite);
    if(normalizeCalendarText(m.casa).includes('montanino'))return home>away?'vinte':home<away?'perse':'pareggiate';
    if(normalizeCalendarText(m.ospite).includes('montanino'))return away>home?'vinte':away<home?'perse':'pareggiate';
    return 'altre';
  };
  function renderCalendar(filter=calendarFilter){
    if(!calendarNode)return;
    calendarFilter=filter;
    calendarNode.replaceChildren();
    const search=normalizeCalendarText(calendarSearchNode?.value);
    const season=calendarSeasonNode?.value||'tutte';
    const result=calendarResultNode?.value||'tutti';
    const customFilter=Boolean(search)||season!=='tutte'||result!=='tutti';
    const rows=calendar.filter(m=>{
      const phaseMatches=filter==='tutte'||(filter==='giocate'&&isPlayed(m))||m.fase===filter;
      const searchMatches=!search||normalizeCalendarText(opponentForMatch(m)).includes(search);
      const seasonMatches=season==='tutte'||seasonForMatch(m)===season;
      const resultMatches=result==='tutti'||resultForMatch(m)===result;
      return phaseMatches&&searchMatches&&seasonMatches&&resultMatches;
    });
    if(customFilter)futureExpanded=true;
    if(calendarCountNode)calendarCountNode.textContent=rows.length+' '+(rows.length===1?'PARTITA TROVATA':'PARTITE TROVATE');
    const playedRows=rows.filter(isPlayed);
    const futureRows=rows.filter(m=>!isPlayed(m));
    const makeFixtureCard=m=>{
      const card=create('article','fixture-card reveal');
      const left=create('div','fixture-count');left.append(create('span','fixture-round',m.fase.toUpperCase()+' / '+String(m.giornata).padStart(2,'0')),create('span','fixture-id',m.id));
      const middle=create('div','fixture-main');
      middle.appendChild(create('p','fixture-when',dateLabel(m)));
      const names=create('div','fixture-names');
      const h=create('strong',m.casa==='Montanino'?'is-ours':'',m.casa);
      const separator=create('span',isPlayed(m)?'fixture-score':'fixture-versus',isPlayed(m)?m.golCasa+' : '+m.golOspite:'VS');
      const a=create('strong',m.ospite==='Montanino'?'is-ours':'',m.ospite);
      names.append(h,separator,a);middle.appendChild(names);
      const loc=create('div','fixture-field',m.campo||'CAMPO DA CONFERMARE');middle.appendChild(loc);
      const side=create('div','fixture-side');
      side.appendChild(create('span','fixture-state '+(isPlayed(m)?'played':'upcoming'),isPlayed(m)?'FINALE':m.data?'PROGRAMMATA':'DA DEFINIRE'));
      if(m.campo)addLink(side,'DOVE SI GIOCA ↗','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(m.campo),'fixture-map');
      if(m.data&&m.ora&&!isPlayed(m)){
        const b=create('button','fixture-ics','+ CALENDARIO');b.type='button';
        b.addEventListener('click',()=>downloadICS(m));side.appendChild(b);
      }
      card.append(left,middle,side);
      if(window.MontaninoTabellini)window.MontaninoTabellini.attach(card,m,side);
      return card;
    };
    playedRows.forEach(m=>calendarNode.appendChild(makeFixtureCard(m)));
    if(futureRows.length){
      const total=futureRows.length;
      const singular=total===1;
      const toggle=create('button','calendar-future-toggle');
      toggle.type='button';
      toggle.id='calendar-future-toggle';
      toggle.setAttribute('aria-controls','calendar-future-list');
      const labelGroup=create('span','calendar-future-toggle-copy');
      labelGroup.append(create('span','calendar-future-kicker','LE PROSSIME GIORNATE'));
      const title=create('strong');
      const sub=create('small','',singular?'1 INCONTRO RESTANTE':total+' INCONTRI RESTANTI');
      labelGroup.append(title,sub);
      const indicator=create('span','calendar-future-indicator');indicator.setAttribute('aria-hidden','true');
      toggle.append(labelGroup,indicator);
      const upcoming=create('div','calendar-upcoming-list');upcoming.id='calendar-future-list';
      upcoming.hidden=!futureExpanded;
      futureRows.forEach(m=>upcoming.appendChild(makeFixtureCard(m)));
      const sync=()=>{
        toggle.setAttribute('aria-expanded',String(futureExpanded));
        title.textContent=futureExpanded?'RIDUCI IL CALENDARIO':'MOSTRA '+total+' '+(singular?'PARTITA DA GIOCARE':'PARTITE DA GIOCARE');
        indicator.textContent=futureExpanded?'−':'+';
        upcoming.hidden=!futureExpanded;
        toggle.classList.toggle('is-expanded',futureExpanded);
      };
      toggle.addEventListener('click',()=>{
        futureExpanded=!futureExpanded;sync();
      });
      calendarNode.append(toggle,upcoming);
      sync();
    }
    if(!rows.length)calendarNode.appendChild(create('p','editorial-empty',search||season!=='tutte'||result!=='tutti'?'NESSUNA PARTITA TROVATA. MODIFICA I FILTRI.':'NESSUNA PARTITA IN QUESTA SEZIONE.'));
    calendarNode.querySelectorAll('.reveal').forEach(el=>el.classList.add('is-visible'));
  }
  function downloadICS(m){
    const safe=s=>String(s).replace(/[\\;,\n]/g,' ');
    const isoLocal=m.data.replace(/-/g,'')+'T'+m.ora.replace(':','')+'00';
    // TZID usa Europe/Rome affinché l'ora locale resti corretta al cambio ora legale.
    const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Montanino//Calendario 2026-27//IT','BEGIN:VEVENT',
      `UID:${m.id}-montanino-2026-27@montanino.local`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,
      `DTSTART;TZID=Europe/Rome:${isoLocal}`,
      `DTEND;TZID=Europe/Rome:${isoLocal.slice(0,9)+String((Number(m.ora.slice(0,2))+2)%24).padStart(2,'0')+isoLocal.slice(11)}`,
      `SUMMARY:${safe(m.casa+' - '+m.ospite)}`,`LOCATION:${safe(m.campo||'Da definire')}`,
      'DESCRIPTION:Orario soggetto a variazioni. Verificare i comunicati ufficiali UISP.',
      'BEGIN:VALARM','TRIGGER:-PT24H','ACTION:DISPLAY',`DESCRIPTION:Promemoria: domani ${safe(m.casa+' - '+m.ospite)}`,'END:VALARM',
      'BEGIN:VALARM','TRIGGER:-PT2H','ACTION:DISPLAY',`DESCRIPTION:Promemoria: tra 2 ore ${safe(m.casa+' - '+m.ospite)}`, 'END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
    const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=`Montanino-${m.id}.ics`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  document.querySelectorAll('[data-calendar-filter]').forEach(btn=>btn.addEventListener('click',()=>{
    document.querySelectorAll('[data-calendar-filter]').forEach(b=>{const on=b===btn;b.classList.toggle('is-active',on);b.setAttribute('aria-pressed',String(on));});
    futureExpanded=!['tutte','giocate'].includes(btn.dataset.calendarFilter);
    renderCalendar(btn.dataset.calendarFilter);
  }));
  [calendarSearchNode,calendarSeasonNode,calendarResultNode].forEach(control=>control?.addEventListener(control===calendarSearchNode?'input':'change',()=>renderCalendar()));
  calendarResetNode?.addEventListener('click',()=>{
    if(calendarSearchNode)calendarSearchNode.value='';
    if(calendarSeasonNode)calendarSeasonNode.value='tutte';
    if(calendarResultNode)calendarResultNode.value='tutti';
    futureExpanded=false;
    document.querySelector('[data-calendar-filter="tutte"]')?.click();
  });
  renderCalendar();
  // Un link diretto a una partita resta raggiungibile anche dentro il calendario chiuso.
  const openLinkedMatch=()=>{
    const hash=decodeURIComponent(location.hash.slice(1));
    if(/^partita-[AR]\d{2}$/.test(hash)){
      let card=document.getElementById(hash);
      if(!card){
        document.querySelector('[data-calendar-filter="tutte"]')?.click();
        card=document.getElementById(hash);
      }
      if(card?.closest('#calendar-future-list')?.hidden){
        document.getElementById('calendar-future-toggle')?.click();
      }
    }
    window.MontaninoTabellini?.openFromHash();
  };
  window.addEventListener('hashchange',openLinkedMatch);
  requestAnimationFrame(openLinkedMatch);

  const coverage=SITE_DATA._statsCoverage||{formations:0,events:0,played:0};
  const coverageEl=$('stats-coverage');
  const formations=coverage.formations??coverage.complete??0;
  const events=coverage.events??coverage.complete??0;
  if(coverageEl&&coverage.played>0){
    coverageEl.hidden=false;
    coverageEl.textContent=`STATISTICHE SU ${coverage.played} GARE GIOCATE · PRESENZE: ${formations} FORMAZIONI VERIFICATE · GOL, ASSIST E CARTELLINI: ${events} CRONOLOGIE VERIFICATE. I DATI ASSENTI NON SONO CONTEGGIATI.`;
  }
  const players=Array.isArray(SITE_DATA.giocatori)?SITE_DATA.giocatori:[];
  const intVal=x=>Math.max(0,Number(x)||0);
  const sum=k=>players.reduce((n,p)=>n+intVal(p[k]),0);
  set('stat-players-total',players.length);
  set('stat-goals-total',events||!coverage.played?sum('gol'):'—');
  set('stat-assists-total',events||!coverage.played?sum('assist'):'—');
  set('stat-apps-total',formations||!coverage.played?sum('presenze'):'—');
  set('stat-mvp-total',sum('mvp'));
  const statsBody=$('player-stats');
  const showLineups=formations||!coverage.played,showEvents=events||!coverage.played;
  const playerPhotoUrl=value=>{
    const file=String(value||'').trim();
    if(/^sb:montanino-[0-9a-f]{32}\.webp$/i.test(file)&&window.MONTANINO_SUPABASE?.url)
      return window.MONTANINO_SUPABASE.url.replace(/\/$/,'')+'/storage/v1/object/public/montanino-partite/'+encodeURIComponent(file.slice(3));
    if(/^assets\/img\/[\p{L}\p{N} _().-]+\.(?:jpe?g|png|webp|avif)$/iu.test(file)&&!file.includes('..'))return file;
    return '';
  };
  const playerNameKey=value=>String(value||'').trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('it');
  const profileCalendar=Array.isArray(SITE_DATA.calendario)?SITE_DATA.calendario:[];
  const profileDetails=SITE_DATA.dettagliPartite&&typeof SITE_DATA.dettagliPartite==='object'?SITE_DATA.dettagliPartite:{};
  const profileDialog=create('div','player-profile-overlay');
  profileDialog.id='player-profile-dialog';
  profileDialog.hidden=true;
  profileDialog.setAttribute('role','dialog');
  profileDialog.setAttribute('aria-modal','true');
  profileDialog.setAttribute('aria-labelledby','player-profile-title');
  const profilePanel=create('section','player-profile-panel');
  const profileClose=create('button','player-profile-close','×');
  profileClose.type='button';
  profileClose.setAttribute('aria-label','Chiudi scheda giocatore');
  const profileKicker=create('p','player-profile-kicker','A.S.D. MONTANINO · SCHEDA GIOCATORE');
  const profileTitle=create('h2','player-profile-title');
  profileTitle.id='player-profile-title';
  const profileSubtitle=create('p','player-profile-subtitle');
  const profileMain=create('div','player-profile-main');
  const profilePortrait=create('div','player-profile-photo');
  profilePortrait.setAttribute('aria-hidden','true');
  const profileIdentity=create('div','player-profile-identity');
  profileIdentity.append(profileKicker,profileTitle,profileSubtitle);
  profileMain.append(profilePortrait,profileIdentity);
  const profileNote=create('p','player-profile-note');
  profileNote.hidden=true;
  const profileMetrics=create('div','player-profile-metrics');
  const profileHistoryTitle=create('h3','player-profile-history-title','PARTITE GIOCATE');
  const profileHistory=create('div','player-profile-history');
  profilePanel.append(profileClose,profileMain,profileNote,profileMetrics,profileHistoryTitle,profileHistory);
  profileDialog.appendChild(profilePanel);
  document.body.appendChild(profileDialog);
  let profileTrigger=null;
  const playerIsClub=value=>playerNameKey(value).includes('montanino');
  function profileEvents(detail,nameKey){
    const counts={gol:0,assist:0,gialli:0,rossi:0};
    const ownEvents=Array.isArray(detail.eventi)?detail.eventi:[];
    ownEvents.forEach(ev=>{
      if(ev.squadra&&!playerIsClub(ev.squadra))return;
      const type=String(ev.tipo||'').toLowerCase();
      const scorer=playerNameKey(ev.giocatore)===nameKey;
      if(scorer&&['gol','gol_rigore','gol(rigore)'].includes(type))counts.gol++;
      if(type==='gol'&&playerNameKey(ev.assist)===nameKey)counts.assist++;
      if(scorer&&type==='giallo')counts.gialli++;
      if(scorer&&type==='rosso')counts.rossi++;
    });
    return counts;
  }
  function renderPlayerProfile(player,trigger){
    profileTrigger=trigger||document.activeElement;
    const name=player.nome||'Giocatore';
    const nameKey=playerNameKey(name);
    profileTitle.textContent=name;
    profileSubtitle.textContent=(player.ruolo||'Ruolo non indicato')+(player.numero!==undefined&&player.numero!==null?' · N° '+player.numero:'');
    profilePortrait.replaceChildren();
    profilePortrait.classList.remove('is-empty','has-photo');
    const photo=playerPhotoUrl(player.foto);
    if(photo){
      const image=create('img');
      image.alt='Ritratto di '+name;
      image.loading='eager';
      image.decoding='async';
      image.onload=()=>profilePortrait.classList.add('has-photo');
      image.onerror=()=>{image.remove();profilePortrait.classList.add('is-empty');};
      image.src=photo;
      profilePortrait.appendChild(image);
    } else {
      profilePortrait.classList.add('is-empty');
    }
    profileNote.hidden=showLineups&&showEvents;
    profileNote.textContent='Alcuni dati della stagione sono in aggiornamento: i trattini indicano statistiche non ancora verificate.';
    profileMetrics.replaceChildren();
    [
      ['PRESENZE',showLineups?(player.presenze??0):'—'],
      ['GOL',showEvents?(player.gol??0):'—'],
      ['ASSIST',showEvents?(player.assist??0):'—'],
      ['MVP',player.mvp??0],
      ['GIALLO',showEvents?(player.gialli??0):'—'],
      ['ROSSI',showEvents?(player.rossi??0):'—']
    ].forEach(([label,value])=>{
      const item=create('div','player-profile-stat');
      item.append(create('small','',label),create('strong','',String(value)));
      profileMetrics.appendChild(item);
    });
    profileHistory.replaceChildren();
    const appearances=[];
    profileCalendar.forEach((match,index)=>{
      if(!isPlayed(match)||!match.id)return;
      const detail=profileDetails[match.id]||{};
      const starters=Array.isArray(detail.titolari)?detail.titolari:[];
      const bench=Array.isArray(detail.panchina)?detail.panchina:[];
      const starter=starters.find(person=>playerNameKey(person.nome)===nameKey);
      const substitute=bench.find(person=>playerNameKey(person.nome)===nameKey);
      const events=Array.isArray(detail.eventi)?detail.eventi:[];
      const substitutionEvent=events.find(ev=>String(ev.tipo||'').toLowerCase()==='sostituzione'&&playerNameKey(ev.entra)===nameKey);
      const enteredAt=substitute?.entrato||substitutionEvent?.minuto;
      if(!starter&&!enteredAt)return;
      appearances.push({match,detail,index,starter,enteredAt});
    });
    appearances.sort((a,b)=>b.index-a.index).forEach(({match,detail,starter,enteredAt})=>{
      const nameHome=match.casa||'Montanino';
      const nameAway=match.ospite||'Avversario';
      const opponent=playerIsClub(nameHome)?nameAway:(playerIsClub(nameAway)?nameHome:nameHome+' · '+nameAway);
      const events=profileEvents(detail,nameKey);
      const counts=[events.gol,events.assist,events.gialli,events.rossi];
      const hasPlayerEvent=counts.some(value=>value>0);
      const card=create('article','player-profile-match');
      const matchTop=create('div','player-profile-match-top');
      matchTop.append(create('span','player-profile-date',dateLabel(match)));
      matchTop.append(create('span','player-profile-role',starter?'TITOLARE':'SUBENTRATO'+(enteredAt?' · '+String(enteredAt).replace(/[′']/g,'')+'′':'')));
      const matchName=create('h4','player-profile-opponent',opponent);
      const matchScore=create('p','player-profile-score',nameHome+'  '+match.golCasa+' : '+match.golOspite+'  '+nameAway);
      const eventTags=create('div','player-profile-event-tags');
      if(showEvents){
        if(events.gol)eventTags.appendChild(create('span','player-profile-tag','⚽ GOL'+(events.gol>1?' ×'+events.gol:'')));
        if(events.assist)eventTags.appendChild(create('span','player-profile-tag','ASSIST'+(events.assist>1?' ×'+events.assist:'')));
        if(events.gialli)eventTags.appendChild(create('span','player-profile-tag','AMMONITO'));
        if(events.rossi)eventTags.appendChild(create('span','player-profile-tag','ESPULSO'));
        if(detail.mvp&&playerNameKey(detail.mvp)===nameKey)eventTags.appendChild(create('span','player-profile-tag player-profile-tag--mvp','★ MVP'));
        if(!hasPlayerEvent&&detail.eventiCompleti===true)eventTags.appendChild(create('span','player-profile-tag player-profile-tag--quiet','PRESENZA'));
        if(detail.eventiCompleti!==true&&(hasPlayerEvent||!eventTags.childElementCount))eventTags.appendChild(create('span','player-profile-tag player-profile-tag--quiet','EVENTI IN AGGIORNAMENTO'));
      } else {
        eventTags.appendChild(create('span','player-profile-tag player-profile-tag--quiet','DATI EVENTI NON VERIFICATI'));
      }
      card.append(matchTop,matchName,matchScore,eventTags);
      profileHistory.appendChild(card);
    });
    if(!appearances.length){
      profileHistory.appendChild(create('p','player-profile-empty','Nessuna presenza individuale risulta ancora collegata ai tabellini delle partite.'));
    }
    profileDialog.hidden=false;
    document.body.classList.add('player-profile-open');
    profileClose.focus();
  }
  function closePlayerProfile(){
    if(profileDialog.hidden)return;
    profileDialog.hidden=true;
    document.body.classList.remove('player-profile-open');
    if(profileTrigger&&profileTrigger.isConnected)profileTrigger.focus({preventScroll:true});
  }
  profileClose.addEventListener('click',closePlayerProfile);
  profileDialog.addEventListener('click',event=>{if(event.target===profileDialog)closePlayerProfile();});
  profileDialog.addEventListener('keydown',event=>{
    if(profileDialog.hidden)return;
    if(event.key==='Escape'){event.preventDefault();closePlayerProfile();return;}
    if(event.key!=='Tab')return;
    const focusable=[...profileDialog.querySelectorAll('button:not([disabled]),a[href]')];
    if(!focusable.length)return;
    if(event.shiftKey&&document.activeElement===focusable[0]){event.preventDefault();focusable[focusable.length-1].focus();}
    else if(!event.shiftKey&&document.activeElement===focusable[focusable.length-1]){event.preventDefault();focusable[0].focus();}
  });
  let statsSortKey='gol';
  let statsSortDirection=-1;
  const statsSortLabels={numero:'#',nome:'giocatore',ruolo:'ruolo',presenze:'presenze',gol:'gol',assist:'assist',gialli:'gialli',rossi:'rossi',mvp:'MVP'};
  function updateStatsSortControls(){
    document.querySelectorAll('.player-stat-table [data-stats-sort]').forEach(button=>{
      const active=button.dataset.statsSort===statsSortKey;
      const header=button.closest('th');
      const indicator=button.querySelector('.stats-sort-indicator');
      if(header)header.setAttribute('aria-sort',active?(statsSortDirection===1?'ascending':'descending'):'none');
      button.classList.toggle('is-active',active);
      if(indicator)indicator.textContent=active?(statsSortDirection===1?'↑':'↓'):'↕';
      const nextDirection=active?-statsSortDirection:1;
      button.setAttribute('aria-label',`Ordina per ${statsSortLabels[button.dataset.statsSort]} in ordine ${nextDirection===1?'crescente':'decrescente'}`);
    });
  }
  function renderStats(){
    if(!statsBody)return;
    statsBody.replaceChildren();
    $('stats-empty').hidden=players.length>0;
    document.querySelector('.player-stat-table').hidden=players.length===0;
    const sorted=[...players].sort((a,b)=>{
      const av=a[statsSortKey],bv=b[statsSortKey];
      const aMissing=av===null||av===undefined||av==='';
      const bMissing=bv===null||bv===undefined||bv==='';
      if(aMissing!==bMissing)return aMissing?1:-1;
      let comparison=0;
      if(['nome','ruolo'].includes(statsSortKey)){
        comparison=String(av??'').localeCompare(String(bv??''),'it',{sensitivity:'base'});
      }else{
        const an=Number(av),bn=Number(bv);
        comparison=Number.isFinite(an)&&Number.isFinite(bn)?an-bn:String(av??'').localeCompare(String(bv??''),'it',{numeric:true,sensitivity:'base'});
      }
      return comparison*statsSortDirection||String(a.nome||'').localeCompare(String(b.nome||''),'it',{sensitivity:'base'});
    });
    sorted.forEach(p=>{
        const tr=create('tr');
        const values=[p.numero??'—',null,p.ruolo||'—',showLineups?(p.presenze??0):'—',showEvents?(p.gol??0):'—',showEvents?(p.assist??0):'—',showEvents?(p.gialli??0):'—',showEvents?(p.rossi??0):'—',p.mvp??0];
        values.forEach((v,i)=>{
          const td=create('td',i===1?'player-name-cell':'',i===1?'':String(v));
          if(i===1){
            const identity=create('span','stats-player');
            const avatar=create('span','stats-player-avatar');
            const src=playerPhotoUrl(p.foto);
            if(src){const image=create('img');image.alt='';image.loading='lazy';image.decoding='async';image.onerror=()=>{image.remove();avatar.classList.remove('has-photo');};image.onload=()=>avatar.classList.add('has-photo');image.src=src;avatar.append(image);}
            identity.append(avatar,create('span','stats-player-name',p.nome||'—'));
            const open=create('button','stats-player-open');
            open.type='button';
            open.setAttribute('aria-label','Apri la scheda di '+(p.nome||'giocatore'));
            open.title='Apri la scheda giocatore';
            open.append(identity,create('span','stats-player-hint','SCHEDA'));
            open.addEventListener('click',()=>renderPlayerProfile(p,open));
            td.append(open);
          }
          tr.appendChild(td);
        });statsBody.appendChild(tr);
    });
    updateStatsSortControls();
  }
  document.querySelectorAll('.player-stat-table [data-stats-sort]').forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.statsSort===statsSortKey)statsSortDirection*=-1;
    else{statsSortKey=button.dataset.statsSort;statsSortDirection=1;}
    renderStats();
  }));
  renderStats();

  const staff=Array.isArray(SITE_DATA.staff)?SITE_DATA.staff:[];
  $('staff-empty').hidden=staff.length>0;
  const staffRoot=$('staff-list');staffRoot.replaceChildren();
  const normalizeStaffGroup=s=>String(s||'').trim().replace(/\s+/g,' ');
  const groupId=s=>normalizeStaffGroup(s).toLocaleLowerCase('it');
  const groupedStaff=new Map();
  const availableGroups=[
    'Dirigenza','Staff tecnico','Comunicazione',
    ...(Array.isArray(SITE_DATA.staffGruppi)?SITE_DATA.staffGruppi:[]),
    ...staff.map(s=>s.gruppo||'Altro staff')
  ];
  const labels=new Map();
  availableGroups.forEach(name=>{
    const clean=normalizeStaffGroup(name);if(clean&&!labels.has(groupId(clean)))labels.set(groupId(clean),clean);
  });
  staff.forEach(member=>{
    const key=groupId(member.gruppo||'Altro staff');
    if(!groupedStaff.has(key))groupedStaff.set(key,[]);
    groupedStaff.get(key).push(member);
  });
  let visibleGroupNumber=0;
  for(const [key,label] of labels){
    const members=groupedStaff.get(key)||[];if(!members.length)continue;
    visibleGroupNumber++;
    const section=create('section','staff-group');
    section.setAttribute('aria-label',label);
    const heading=create('div','staff-group-heading');
    const number=create('span','staff-group-number',String(visibleGroupNumber).padStart(2,'0'));
    const title=create('h3','staff-group-title',label);
    const count=create('span','staff-group-count',members.length===1?'01 PERSONA':String(members.length).padStart(2,'0')+' PERSONE');
    heading.append(number,title,count);
    const cards=create('div','staff-grid');
    for(const s of members){
      const card=create('article','staff-card reveal');
      const media=create('div','staff-card-media');
      if(s.foto){
        const im=document.createElement('img');
        im.src='assets/img/'+encodeURIComponent(s.foto);im.alt='Ritratto di '+(s.nome||'membro staff');im.loading='lazy';
        im.onerror=()=>{im.remove();media.appendChild(create('span','staff-initial',String(s.nome||'M').split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()));};
        media.appendChild(im);
      } else media.appendChild(create('span','staff-initial',String(s.nome||'M').split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()));
      const details=create('div','staff-details');
      details.append(create('small','','A.S.D. MONTANINO'),create('strong','',s.nome||'NOME DA INSERIRE'),create('span','',s.ruolo||''));
      card.append(media,details);cards.appendChild(card);
    }
    section.append(heading,cards);staffRoot.appendChild(section);
  }

  const sponsors=Array.isArray(SITE_DATA.sponsor)?SITE_DATA.sponsor:[];
  $('sponsors-empty').hidden=sponsors.length>0;
  sponsors.forEach(s=>{
    const node=create('div','sponsor-tile reveal');
    const container=(s.sito&&/^https?:\/\//.test(s.sito))?create('a','sponsor-inner'):create('div','sponsor-inner');
    if(container.tagName==='A'){container.href=s.sito;container.target='_blank';container.rel='noopener noreferrer';}
    if(s.logo){const im=document.createElement('img');im.src='assets/img/'+encodeURIComponent(s.logo);im.alt='Logo '+(s.nome||'sponsor');im.loading='lazy';container.appendChild(im);}
    else container.append(create('strong','sponsor-wordmark',s.nome||''));
    container.append(create('small','sponsor-tier',s.categoria||'PARTNER UFFICIALE'));
    node.appendChild(container);$('sponsors-list').appendChild(node);
  });

  const socials=SITE_DATA.social||{};
  const channelNames=[['instagram','INSTAGRAM','IG'],['facebook','FACEBOOK','FB'],['tiktok','TIKTOK','TT']];
  channelNames.forEach(([key,name,abbr])=>{
    const url=socials[key];const li=create('div','social-channel '+(!url?'social-channel-disabled':''));
    if(url && /^https?:\/\//.test(url)){
      const a=addLink(li,'',url,'social-channel-link');
      a.append(create('span','social-channel-icon',abbr),create('strong','',name),create('span','','↗'));
    } else {
      li.append(create('span','social-channel-icon',abbr),create('strong','',name),create('small','','LINK IN ARRIVO'));
    }
    $('social-links').appendChild(li);
  });

  const photos = Array.isArray(SITE_DATA.galleria) ? SITE_DATA.galleria : [];
  // Mantiene la foto dei portieri in ogni caso, anche se Supabase conserva le prime sette.
  const portieri = photos.find(item => /^rosa-08\.(?:png|webp)$/i.test(String(item.foto || '')));
  if (portieri) {
    portieri.foto = 'rosa-08.png';
    portieri.titolo ||= 'LA NOSTRA ROSA / 08';
    portieri.sottotitolo ||= 'PORTIERI · BANCHETTI E MADRUCCI';
  } else {
    photos.push({
      titolo: 'LA NOSTRA ROSA / 08',
      sottotitolo: 'PORTIERI · BANCHETTI E MADRUCCI',
      foto: 'rosa-08.png'
    });
  }

  const gallery = $('roster');
  photos.forEach((item, i) => {
    const button = document.createElement('button');
    button.className = 'roster-card reveal'; button.type = 'button';
    button.setAttribute('aria-label', 'Apri fotografia: ' + (item.titolo || `Gruppo ${i + 1}`));
    const photo = document.createElement('img');
    photo.src = 'assets/img/' + encodeURIComponent(item.foto || '') + '?v=20261104';
    photo.alt = item.titolo || `Foto di gruppo ${i+1} del Montanino`;
    photo.loading = 'lazy'; photo.decoding = 'async';
    const overlay = document.createElement('span'); overlay.className='roster-overlay';
    const counter=document.createElement('small');counter.textContent=`0${i+1} / 0${photos.length}`;
    const title=document.createElement('strong'); title.textContent=item.titolo || `GRUPPO ${i+1}`;
    const sub=document.createElement('em');sub.textContent=item.sottotitolo || 'LA NOSTRA ROSA';
    overlay.append(counter,title,sub);
    const arrow=document.createElement('span');arrow.className='roster-arrow';arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');
    button.append(photo,overlay,arrow);
    button.addEventListener('click',()=>openLightbox(i));
    gallery.appendChild(button);
  });

  const dialog = $('lightbox'), big = $('lightbox-img'), label = $('lightbox-caption');
  let active = -1, before = null;
  function showPhoto(i) {
    if (!photos.length) return;
    active = (i + photos.length) % photos.length;
    big.src = 'assets/img/' + encodeURIComponent(photos[active].foto) + '?v=20261104';
    big.alt = photos[active].titolo || 'Foto della rosa';
    label.textContent = `${photos[active].titolo || 'ROSA'} — ${active+1} / ${photos.length}`;
  }
  function openLightbox(i) {
    before = document.activeElement;
    showPhoto(i); dialog.hidden=false; document.body.classList.add('modal-open');
    dialog.querySelector('.lightbox-close').focus();
  }
  function closeLightbox() {
    if (dialog.hidden) return;
    dialog.hidden=true; document.body.classList.remove('modal-open');
    big.removeAttribute('src'); if (before && before.focus) before.focus();
  }
  dialog.querySelector('.lightbox-close').addEventListener('click',closeLightbox);
  dialog.querySelector('.lightbox-prev').addEventListener('click',()=>showPhoto(active-1));
  dialog.querySelector('.lightbox-next').addEventListener('click',()=>showPhoto(active+1));
  dialog.addEventListener('click',e=>{if(e.target===dialog) closeLightbox();});
  document.addEventListener('keydown',e=>{
    if (dialog.hidden) return;
    if (e.key==='Escape') closeLightbox();
    if (e.key==='ArrowLeft') showPhoto(active-1);
    if (e.key==='ArrowRight') showPhoto(active+1);
    if (e.key==='Tab') {
      const focusables=[...dialog.querySelectorAll('button:not([disabled])')];
      const ix=focusables.indexOf(document.activeElement);
      if(e.shiftKey && ix===0){e.preventDefault();focusables[focusables.length-1].focus();}
      if(!e.shiftKey && ix===focusables.length-1){e.preventDefault();focusables[0].focus();}
    }
  });

  // I contenuti caricati dal database vengono inseriti dopo l'avvio degli
  // effetti: non lasciarli invisibili perché l'IntersectionObserver è già partito.
  document.querySelectorAll('.roster-card.reveal, .staff-card.reveal, .sponsor-tile.reveal').forEach(node => node.classList.add('is-visible'));

  const toggle = $('menu-toggle'), nav = $('nav');
  function closeMenu(){nav.classList.remove('open');toggle.classList.remove('active');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Apri menu');}
  toggle.addEventListener('click',()=>{
    const open=nav.classList.toggle('open');toggle.classList.toggle('active',open);
    toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Chiudi menu':'Apri menu');
  });
  nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
  document.addEventListener('click',e=>{if(!nav.contains(e.target) && !toggle.contains(e.target))closeMenu();});

  /* Countdown solo quando è stata inserita una data confermata. */
  const cd = $('countdown');
  if (next.dataISO) {
    const kickoff = new Date(next.dataISO).getTime();
    if (Number.isFinite(kickoff) && kickoff > Date.now()) {
      cd.hidden = false;
      const labels = [['giorni',86400000],['ore',3600000],['minuti',60000],['secondi',1000]];
      labels.forEach(([name])=>{const part=document.createElement('span');part.className='count-unit';
        const val=document.createElement('strong');val.dataset.unit=name;val.textContent='00';
        const caption=document.createElement('small');caption.textContent=name;part.append(val,caption);cd.appendChild(part);
      });
      const tick=()=>{
        let d=kickoff-Date.now();if(d<=0){cd.hidden=true;clearInterval(timer);return;}
        labels.forEach(([name,ms])=>{const n=Math.floor(d/ms);d%=ms;cd.querySelector(`[data-unit="${name}"]`).textContent=String(n).padStart(2,'0');});
      };
      tick(); const timer=setInterval(tick,1000);
    }
  }
})();
