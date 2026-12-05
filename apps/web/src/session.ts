import {SessionClient} from '@campuslife/auth-client';
/** Web calls serialize; timer/focus verification shares its in-flight result with actions. */
export class WebSessionClient extends SessionClient {
  private commands:Promise<void>=Promise.resolve();
  private verification:Promise<void>|null=null;
  override verify():Promise<void>{
    if(this.verification)return this.verification;
    const run=super.verify();this.verification=run;
    void run.then(()=>{this.verification=null;},()=>{this.verification=null;});
    return run;
  }
  override authorizedCall(...args:Parameters<SessionClient['authorizedCall']>):Promise<unknown>{
    const run=this.commands.then(()=>super.authorizedCall(...args));
    this.commands=run.then(()=>{},()=>{});return run;
  }
  override async signOut():Promise<void>{
    await this.commands;
    await this.verification?.catch(()=>{});
    await super.signOut();
  }
}
