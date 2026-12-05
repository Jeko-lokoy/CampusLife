import type { StudentView,Meeting } from '@campuslife/shared';
export type PageName='overview'|'students'|'meetings'|'records'|'stickers'|'campuses'|'serving'|'review'|'audit'|'settings'|'imports'|'reports';
export interface WorkspaceProps {campus:string;selection:Map<string,StudentView>;setSelection:(value:Map<string,StudentView>)=>void;meeting:Meeting|null;setMeeting:(value:Meeting|null)=>void;go:(value:PageName)=>void;}
