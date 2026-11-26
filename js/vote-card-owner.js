/* Owner-only vote-card UI. No token, GPS or personal data enters the card or its URL. */
(function () {
  'use strict';
  var COPY = {
    en: { title:'Print & share your card', intro:'Put your card on the bar or share it with your guests. Free, for every claimed bar.', make:'Make my card', loading:'Making your card…', a6:'Print A6', a4:'Print A4', download:'Download PNG', share:'Share image', copy:'Copy link', wa:'WhatsApp', copied:'Link copied', error:'Could not make your card. Check your connection and try again.', printError:'Please allow the print window and try again.', shareError:'Image not shared. You can download it or use the links below.', alt:'Printable Vote for card', lang:'Card language', ready:'Ready to print or share.' },
    es: { title:'Imprime y comparte tu tarjeta', intro:'Pon la tarjeta en el bar o compártela con tus clientes. Gratis, para todos los bares reclamados.', make:'Crear mi tarjeta', loading:'Creando tu tarjeta…', a6:'Imprimir A6', a4:'Imprimir A4', download:'Descargar PNG', share:'Compartir imagen', copy:'Copiar enlace', wa:'WhatsApp', copied:'Enlace copiado', error:'No se pudo crear la tarjeta. Comprueba tu conexión e inténtalo de nuevo.', printError:'Permite la ventana de impresión e inténtalo de nuevo.', shareError:'No se compartió la imagen. Puedes descargarla o usar los enlaces de abajo.', alt:'Tarjeta imprimible Vota por', lang:'Idioma de la tarjeta', ready:'Lista para imprimir o compartir.' }
  };
  function el(tag, cls, text) { var n=document.createElement(tag); if(cls)n.className=cls; if(text)n.textContent=text; return n; }
  function mount(root, data, language) {
    if (!root || !data || !data.barId || !data.voteCard || !data.claimed) return;
    var L=COPY[language==='es'?'es':'en'], cardLang=language==='es'?'es':'en', image=null, file=null, objectUrl=null, generation=0;
    var section=el('details','card owner-section owner-vote-card no-print'), summary=el('summary','',L.title);section.id='owner-sec-vote-card';
    section.appendChild(summary);
    var body=el('div','owner-section-body owner-vote-card-body'); section.appendChild(body); body.appendChild(el('p','disclaimer',L.intro));
    var toggle=el('div','owner-vote-card-lang'); toggle.setAttribute('role','group'); toggle.setAttribute('aria-label',L.lang);
    ['en','es'].forEach(function(k){ var b=el('button',k===cardLang?'on':'',k.toUpperCase()); b.type='button'; b.dataset.cardLang=k; b.onclick=function(){cardLang=k;[].forEach.call(toggle.children,function(c){c.classList.toggle('on',c===b)});generate()};toggle.appendChild(b)});
    body.appendChild(toggle);
    var make=el('button','btn btn-sun',L.make); make.type='button'; body.appendChild(make);
    var status=el('p','bar-meta');status.setAttribute('role','status');body.appendChild(status);
    var preview=el('img','owner-vote-card-preview');preview.alt=L.alt;preview.hidden=true;body.appendChild(preview);
    var actions=el('div','owner-vote-card-actions');actions.hidden=true;body.appendChild(actions);
    function button(label,fn){var b=el('button','btn btn-ghost',label);b.type='button';b.onclick=fn;actions.appendChild(b);return b}
    function print(size) {
      if (!image) return;
      var w=window.open('','_blank');
      if(!w){status.textContent=L.printError;return}
      // Only this generated local image goes to the print window. No owner tokens / private URL.
      w.opener=null;
      w.document.open();w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>PintHawaii</title><link rel="stylesheet" href="/css/vote-card-print-'+size+'.css?v=940"></head><body><img alt="PintHawaii" src="'+image+'"></body></html>');w.document.close();
      var im=w.document.querySelector('img');
      function ready(){setTimeout(function(){if(!w.closed){w.focus();w.print()}},250)}
      if(im.complete) ready(); else im.onload=ready;
    }
    button(L.a6,function(){print('a6')});button(L.a4,function(){print('a4')});
    button(L.download,function(){if(!objectUrl)return;var a=el('a');a.href=objectUrl;a.download='pinthawaii-vote-'+data.barId+'-'+cardLang+'.png';a.click()});
    var share=button(L.share,async function(){
      if(!file)return;
      try{await navigator.share({files:[file],title:(cardLang==='es'?'Vota por ':'Vote for ')+(data.name||'')})}
      catch(e){if(e.name!=='AbortError')status.textContent=L.shareError}
    });share.hidden=true;
    button(L.copy,async function(){var link=window.PLVoteCard.barUrl(data.barId,cardLang);try{await navigator.clipboard.writeText(link);status.textContent=L.copied}catch(_){var input=el('input');input.readOnly=true;input.value=link;body.appendChild(input);input.select()}});
    var wa=el('a','btn btn-ghost',L.wa);wa.target='_blank';wa.rel='noopener noreferrer';actions.appendChild(wa);
    async function generate(){
      var gen=++generation;make.disabled=true;actions.hidden=true;preview.hidden=true;status.textContent=L.loading;
      try{
        // The authenticated owner payload is the card/count endpoint. It only supplies the
        // count to CLAIMED bars (any plan); unclaimed owners get no card. Refresh on opening
        // the dashboard; live public count is cached server-side for at most 10 minutes.
        var count = Number(data.publicBarCount);
        if (!(data.voteCard && data.claimed && count > 0)) throw new Error('not_claimed');
        var canvas=await window.PLVoteCard.draw({name:(data.profile&&data.profile.name)||data.name,barId:data.barId,lang:cardLang,count:count});
        var blob=await new Promise(function(resolve){canvas.toBlob(resolve,'image/png')});if(!blob)throw new Error('png');
        if(gen!==generation||!root.contains(section))return;
        if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(blob);
        image=canvas.toDataURL('image/png');preview.src=image;preview.hidden=false;
        file=typeof File==='function'?new File([blob],'pinthawaii-vote-'+data.barId+'-'+cardLang+'.png',{type:'image/png'}):null;
        share.hidden=!(file&&navigator.share&&navigator.canShare&&navigator.canShare({files:[file]}));
        wa.href='https://wa.me/?text='+encodeURIComponent((cardLang==='es'?'Vota por ':'Vote for ')+((data.profile&&data.profile.name)||data.name)+' '+window.PLVoteCard.barUrl(data.barId,cardLang));
        actions.hidden=false;status.textContent=L.ready;
      }catch(_){if(gen===generation)status.textContent=L.error}
      finally{if(gen===generation)make.disabled=false}
    }
    make.onclick=generate;
    // Revoke blob URLs when the owner dashboard rerenders (no personal data kept).
    if(root._voteCardCleanup)root._voteCardCleanup();
    root._voteCardCleanup=function(){generation++;if(objectUrl)URL.revokeObjectURL(objectUrl)};
    var account=root.querySelector('.owner-account-card');
    if(account)root.insertBefore(section,account);else root.appendChild(section);
  }
  window.PLVoteCardOwner={mount:mount};
})();
