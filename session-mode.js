// Local UI disclosure only, with no effect on shared phase or permissions.
import {$} from './common.js';
let previous='';
export function syncSessionMode(uid,c){
 const n=Number(c?.session),p=Number(c?.phase),valid=!!uid&&[1,2,3].includes(n)&&!c.resetting;
 const active=valid&&Number(c.phaseSession)===n&&p>=1&&p<=8;
 const key=valid?uid+'/'+n+'/'+(active?'active':'idle'):'';
 if(key===previous)return;
 previous=key;$('preparationGroup').open=!active;
 if(active)$('maintenanceDetails').open=false;
}
