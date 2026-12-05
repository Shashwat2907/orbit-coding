import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {readHistory} from '@/lib/server/storage-services';
import {z} from 'zod';
export async function GET(r: Request) {return endpoint(async () => {
  const id = await owner(r), params = new URL(r.url).searchParams;
  const parsed = z.enum(['attempts','messages','sessions','development']).safeParse(params.get('kind'));
  if (!parsed.success) throw new HttpError(400, 'Choose attempts, messages, sessions or development.');
  const limit = z.number().int().min(1).max(200).parse(Math.min(200, Math.max(1, Number(params.get('limit')) || 100)));
  const raw = params.get('before');
  let before: {at: string; id: string} | undefined;
  if (raw) {
    const separator = raw.indexOf('|');
    before = z.object({at: z.string().datetime({offset: true}), id: z.string().min(1).max(2000)})
      .parse({at: raw.slice(0, separator), id: separator < 0 ? '' : raw.slice(separator+1)});
  }
  return json(await readHistory(id, parsed.data, {limit, before}));
});}
