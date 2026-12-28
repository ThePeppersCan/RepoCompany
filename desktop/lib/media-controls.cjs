'use strict';
const {syncState}=require('./suno-playback.cjs');
const actions=new Set(['reparty-pause','reparty-next','reparty-mute','reparty-volume','reparty-leave','wibs-mute','wibs-deafen','wibs-leave']);
function control(value){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['action','value'].includes(k))||!actions.has(value.action))throw TypeError('Invalid audio control.');if(value.action==='reparty-volume'){if(!Number.isFinite(value.value)||value.value<0||value.value>100)throw TypeError('Invalid Reparty volume.');return {action:value.action,value:value.value};}if(value.value!==undefined)throw TypeError('Unexpected audio value.');return {action:value.action};}
function empty(){return {reparty:{open:false,active:false,playing:false,paused:false,muted:false,canControl:false,canVolume:true,connected:false,volume:70,room:'',title:''},voice:{active:false,muted:false,deafened:false,canMute:false,canDeafen:false,name:'Wibs'}};}
function status(value){if(!value||typeof value!=='object'||!value.reparty||!value.voice)throw TypeError('Invalid audio status.');const out=empty();for(const group of ['reparty','voice'])for(const key of Object.keys(out[group])){const v=value[group][key];if(typeof out[group][key]==='boolean')out[group][key]=v===true;else if(typeof out[group][key]==='string')out[group][key]=typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,160):'';}out.reparty.suno=syncState(value.reparty.suno);out.reparty.volume=Number.isFinite(value.reparty.volume)?Math.max(0,Math.min(100,value.reparty.volume)):70;return out;}
function sameControls(previous, next) {
  return ['reparty', 'voice'].every(group =>
    Object.keys(next[group]).every(key => key === 'suno' || previous[group][key] === next[group][key]));
}
module.exports={control,status,empty,sameControls};
