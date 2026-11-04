import { z } from 'zod';
import type { AgingReport, AttentionItem } from '../../main/services/billing/aging.service';
import type { DocDetail, DocRow } from '../../main/services/billing/documents';
import type { PartyRow } from '../../main/services/party.service';
import type { SettlementRow } from '../../main/services/settlement.service';
import { CreateBillSchema } from '../schemas/bill';
import { IsoDateSchema } from '../schemas/common';
import { CreateInvoiceSchema } from '../schemas/invoice';
import { CreatePartySchema } from '../schemas/party';
import { PaySchema } from '../schemas/settlement';
import { out } from './define';

const DocFilterSchema = z.object({
  status: z.enum(['UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'VOID']).optional(),
  partyId: z.string().optional(), from: IsoDateSchema.optional(), to: IsoDateSchema.optional(), q: z.string().optional()
}).optional();
const idOnly = z.object({ id: z.string() });
const voidInput = z.object({ id: z.string(), reason: z.string().trim().min(1) });
const docType = z.enum(['INVOICE', 'BILL']);
const printInput = z.object({ kind: docType, id: z.string(), mode: z.enum(['pdf', 'print']) });

export const billingApi = {
  'party:list': out<PartyRow[]>()(z.object({ role: z.enum(['CUSTOMER', 'VENDOR']).optional(), q: z.string().optional(), includeInactive: z.boolean().optional() }).optional()),
  'party:create': out<PartyRow>()(CreatePartySchema),
  'party:update': out<PartyRow>()(z.object({ id: z.string(), patch: CreatePartySchema.partial() })),
  'party:deactivate': out<null>()(idOnly),
  'invoice:create': out<{ invoiceId: string; invoiceNumber: string; journalId: string; total: number }>()(CreateInvoiceSchema),
  'invoice:get': out<DocDetail>()(idOnly),
  'invoice:list': out<DocRow[]>()(DocFilterSchema),
  'invoice:void': out<null>()(voidInput),
  'bill:create': out<{ billId: string; billNumber: string; journalId: string; total: number }>()(CreateBillSchema),
  'bill:get': out<DocDetail>()(idOnly),
  'bill:list': out<DocRow[]>()(DocFilterSchema),
  'bill:void': out<null>()(voidInput),
  'settlement:pay': out<{ settlementId: string; journalId: string; newStatus: string; remaining: number }>()(PaySchema),
  'settlement:list': out<SettlementRow[]>()(z.object({ documentType: docType, documentId: z.string() })),
  'settlement:reverse': out<null>()(voidInput),
  'billing:print': out<{ done: boolean; filePath?: string }>()(printInput),
  'aging:get': out<AgingReport>()(z.object({ type: docType, asOf: IsoDateSchema.optional() })),
  'attention:list': out<AttentionItem[]>()(z.undefined())
};
