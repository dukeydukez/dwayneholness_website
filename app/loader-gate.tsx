/**
 * Inline head script. Decides before first paint whether the homepage loader
 * runs, so the hero never flashes. Homepage only. The fail-safe removes
 * `is-loading` after FAILSAFE_MS so a failed hydration can never leave the
 * page covered.
 */
export const LOADER_FLAG = 'dh-loader'
export const LOADER_FAILSAFE_MS = 4000

export const LOADER_GATE_SCRIPT = `(function(){try{
var d=document.documentElement;
if(location.pathname!=='/')return;
var force=/[?&]loader=1(?:&|$)/.test(location.search);
var seen=false;
try{seen=sessionStorage.getItem('${LOADER_FLAG}')==='1'}catch(e){}
if(seen&&!force)return;
d.classList.add('is-loading');
window.__dhLoaderFailsafe=setTimeout(function(){d.classList.remove('is-loading','is-dailies')},${LOADER_FAILSAFE_MS});
}catch(e){}})();`

export function LoaderGate() {
  return <script dangerouslySetInnerHTML={{ __html: LOADER_GATE_SCRIPT }} />
}
