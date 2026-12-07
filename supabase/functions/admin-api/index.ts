import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { DEFAULT_WORD_BANK } from '../_shared/wordBank.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function extractErrorMessage(err: unknown, fallback = 'Admin error'): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message?: unknown }).message || '').trim();
    if (msg) return msg;
  }
  return fallback;
}

function randomHex(bytesLen: number): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return new Uint8Array(digest);
}

async function verifyConstantTime(input: string, secret: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(input), sha256(secret)]);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const configuredPasscode = Deno.env.get('ADMIN_PASSCODE')?.trim() || '';
    const supabase = createClient(supabaseUrl, serviceKey);

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action || '');

    if (action === 'status') {
      return jsonResponse({
        configured: configuredPasscode.length > 0,
        usingEnvSecret: true,
      });
    }

    if (action === 'auth') {
      if (!configuredPasscode) {
        return jsonResponse(
          { error: 'ADMIN_PASSCODE secret is not set in Supabase Edge Functions.' },
          403
        );
      }
      const passcode = String(body.passcode || '');
      if (!passcode || !(await verifyConstantTime(passcode, configuredPasscode))) {
        return jsonResponse({ error: 'Invalid admin passcode.' }, 401);
      }
      const token = randomHex(24);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      await supabase.from('admin_sessions').insert({ token, expires_at: expiresAt });
      return jsonResponse({ token });
    }

    if (action === 'logout') {
      const token = String(body.adminToken || '');
      if (token) {
        await supabase.from('admin_sessions').delete().eq('token', token);
      }
      return jsonResponse({ ok: true });
    }

    // All remaining actions require valid admin session token
    const adminToken = String(body.adminToken || '');
    if (!adminToken) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }
    const { data: session } = await supabase
      .from('admin_sessions')
      .select('*')
      .eq('token', adminToken)
      .maybeSingle();

    if (!session || new Date(session.expires_at).getTime() < Date.now()) {
      return jsonResponse({ error: 'Unauthorized or expired session' }, 401);
    }

    async function ensureSeededIfEmpty() {
      const { count } = await supabase
        .from('words')
        .select('id', { count: 'exact', head: true });
      if ((count || 0) === 0) {
        const rows = DEFAULT_WORD_BANK.map((w) => ({
          id: w.id,
          word: w.word,
          category: w.category,
          hint: w.hint,
          related_word: w.relatedWord,
          alternative_spellings: w.alternativeSpellings || [],
          is_active: w.isActive,
        }));
        for (let i = 0; i < rows.length; i += 250) {
          await supabase.from('words').upsert(rows.slice(i, i + 250));
        }
      }
    }

    if (action === 'overview') {
      const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const [{ data: roomRows }, { data: wordRows }] = await Promise.all([
        supabase
          .from('rooms')
          .select('room_code, phase, round_number, public_state')
          .gte('updated_at', cutoff),
        supabase.from('words').select('id, is_active'),
      ]);

      const activeRooms = (roomRows || []).map((r) => {
        const st = r.public_state as { players?: unknown[]; settings?: { gameMode?: string } };
        return {
          roomCode: r.room_code,
          phase: r.phase,
          playerCount: Array.isArray(st?.players) ? st.players.length : 0,
          mode: st?.settings?.gameMode || 'classic',
          roundNumber: r.round_number,
        };
      });

      const hasDbWords = (wordRows || []).length > 0;
      const totalWords = hasDbWords ? wordRows!.length : DEFAULT_WORD_BANK.length;
      const activeWords = hasDbWords
        ? wordRows!.filter((w) => w.is_active).length
        : DEFAULT_WORD_BANK.filter((w) => w.isActive).length;

      return jsonResponse({
        totalWords,
        activeWords,
        activeRoomsCount: activeRooms.length,
        activeRooms,
      });
    }

    if (action === 'add_word') {
      await ensureSeededIfEmpty();
      const word = String(body.word || '').trim();
      const category = String(body.category || '').trim();
      const hint = String(body.hint || '').trim();
      const relatedWord = String(body.relatedWord || word).trim();
      const alternativeSpellings = Array.isArray(body.alternativeSpellings)
        ? body.alternativeSpellings.map((s) => String(s).trim()).filter(Boolean)
        : [];

      if (!word || !category || !hint) {
        return jsonResponse({ error: 'Word, category, and hint are required' }, 400);
      }

      const { data: existing } = await supabase
        .from('words')
        .select('id')
        .ilike('word', word)
        .maybeSingle();
      if (existing) {
        return jsonResponse({ error: 'This word already exists in the bank' }, 409);
      }

      const id = `custom-${Date.now()}-${randomHex(3)}`;
      const { error } = await supabase.from('words').insert({
        id,
        word,
        category,
        hint,
        related_word: relatedWord,
        alternative_spellings: alternativeSpellings,
        is_active: true,
      });
      if (error) throw error;

      return jsonResponse(
        {
          word: {
            id,
            word,
            category,
            hint,
            relatedWord,
            alternativeSpellings,
            isActive: true,
          },
        },
        201
      );
    }

    if (action === 'toggle_word') {
      await ensureSeededIfEmpty();
      const id = String(body.id || '');
      const isActive = Boolean(body.isActive);
      const { error } = await supabase
        .from('words')
        .update({ is_active: isActive })
        .eq('id', id);
      if (error) throw error;
      return jsonResponse({ ok: true });
    }

    if (action === 'delete_word') {
      await ensureSeededIfEmpty();
      const id = String(body.id || '');
      const { error } = await supabase.from('words').delete().eq('id', id);
      if (error) throw error;
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Unknown admin action' }, 400);
  } catch (err) {
    console.error('admin-api error:', err);
    return jsonResponse(
      { error: extractErrorMessage(err, 'Admin error') },
      500
    );
  }
});
