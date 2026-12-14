import {AsyncLocalStorage} from 'node:async_hooks';
import type {TransferCategory} from '../domain/database-usage.ts';

type ReadCategory=Exclude<TransferCategory,'acknowledgement'>;
const acknowledgement=new AsyncLocalStorage<boolean>();

export function withAcknowledgementTransfer<T>(run:()=>T):T{
 return acknowledgement.run(true,run);
}

export function transferCategory(explicit?:ReadCategory):TransferCategory{
 return explicit??(acknowledgement.getStore()?'acknowledgement':'other');
}

export type PostgresTransferOptions={measure?:boolean;transferCategory?:ReadCategory};
