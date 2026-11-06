(() => {
  let open=false;
  window.__apazPlayerState=value=>{open=value;};
  window.ApazPlayer={open:item=>{open=true;window.ApazAndroid.play(JSON.stringify(item));},close:()=>{window.ApazAndroid.closePlayer();},isOpen:()=>open};
})();
