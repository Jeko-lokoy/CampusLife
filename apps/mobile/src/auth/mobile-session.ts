import {SessionClient,SessionError} from '@campuslife/auth-client';
import {type Permission} from '@campuslife/shared';
/** Coordinate online operations without placing local capture ticks behind network work. */
export class MobileSessionClient extends SessionClient {
  private commands:Promise<void>=Promise.resolve();
  private verification:Promise<void>|null=null;
  private localTick:Promise<void>|null=null;
  private lifecycle:Promise<void>|null=null;
  private activeCommand:Promise<unknown>|null=null;
  private epoch=0;
  override verify():Promise<void>{
    if(this.verification)return this.verification;
    if(this.activeCommand)return this.activeCommand.catch(()=>{}).then(()=>this.verify());
    const lifecycle=this.lifecycle,tick=this.localTick;
    const run=(async()=>{await lifecycle;await tick;await super.verify();})();this.verification=run;
    void run.then(()=>{if(this.verification===run)this.verification=null;},()=>{if(this.verification===run)this.verification=null;});return run;
  }
  override tick():Promise<void>{
    // Scanning must never wait for a refresh, sign-in or sign-out network request.
    if(this.verification||this.lifecycle||this.activeCommand)return Promise.resolve();
    if(this.localTick)return this.localTick;
    const run=super.tick();this.localTick=run;void run.then(()=>{if(this.localTick===run)this.localTick=null;},()=>{if(this.localTick===run)this.localTick=null;});return run;
  }
  override authorizedCall(...args:Parameters<SessionClient['authorizedCall']>):Promise<unknown>{
    const epoch=this.epoch;
    const run=this.commands.then(async()=>{if(epoch!==this.epoch)throw new SessionError('denied');await this.lifecycle;if(epoch!==this.epoch)throw new SessionError('denied');const operation=super.authorizedCall(...args);this.activeCommand=operation;try{return await operation;}finally{if(this.activeCommand===operation)this.activeCommand=null;}});
    this.commands=run.then(()=>{},()=>{});return run;
  }
  private coordinateLifecycle(task:()=>Promise<void>):Promise<void>{
    this.epoch++;const pending=[this.commands,this.verification,this.localTick,this.lifecycle];
    const run=Promise.all(pending.map(item=>item?.catch(()=>{}))).then(task);this.lifecycle=run;
    void run.then(()=>{if(this.lifecycle===run)this.lifecycle=null;},()=>{if(this.lifecycle===run)this.lifecycle=null;});return run;
  }
  override restore(){return this.coordinateLifecycle(()=>super.restore());}
  override signIn(...args:Parameters<SessionClient['signIn']>){return this.coordinateLifecycle(()=>super.signIn(...args));}
  override signOut(){return this.coordinateLifecycle(()=>super.signOut());}
  override canAccess(permission:Permission,campusId?:string):boolean{
    // Use the base client's actual stored grant/clock checks, never a UI-state copy.
    return this.state.status==='loading'?this.grantAllows(permission,campusId):super.canAccess(permission,campusId);
  }
}
