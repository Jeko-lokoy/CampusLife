'use client';
import { createContext,useContext } from 'react';
export interface SyncContextValue {loaded:boolean;busy:boolean;message:string;lastAt:string|null;counts:{review:number;accepted:number;rejected:number;pending:number};issues:Array<{operation_id:string;code:string}>;run:()=>Promise<void>;retry:()=>Promise<void>;reset:()=>Promise<void>;}
export const SyncContext=createContext<SyncContextValue>({loaded:false,busy:false,message:'',lastAt:null,counts:{review:0,accepted:0,rejected:0,pending:0},issues:[],run:async()=>{},retry:async()=>{},reset:async()=>{}});
export const useSync=()=>useContext(SyncContext);
