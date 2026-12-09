import type { RealtimeChannel } from '@supabase/supabase-js';
import type { OnlineRoomSnapshot } from '../components/OnlineRoom';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ChatMessage,
  EmojiReactionEvent,
  PlayerCardSecret,
  PublicRoomSummary,
  WordEntry,
} from '../types/game';

export interface CloudLeaderboardEntry {
  playerKey: string;
  displayName: string;
  avatarId: string;
  points: number;
  wins: number;
  gamesPlayed: number;
}

export interface GameActionResponse {
  ok?: boolean;
  error?: string;
  roomCode?: string;
  playerId?: string;
  playerToken?: string;
  room?: OnlineRoomSnapshot;
  myCard?: PlayerCardSecret | null;
  fanCard?: PlayerCardSecret | null;
  serverNow?: number;
}

export const SUPABASE_MISSING_ERROR =
  'Online Multiplayer needs Supabase configured (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY). Pass the Phone still works offline!';

async function invokeFunction<T>(
  fnName: 'game-action' | 'admin-api',
  payload: Record<string, unknown>
): Promise<T> {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error(SUPABASE_MISSING_ERROR);
  }
  const { data, error } = await supabase.functions.invoke<T & { error?: string }>(
    fnName,
    {
      body: payload,
    }
  );
  if (error) {
    // Extract error message from FunctionsHttpError context if present
    let msg = error.message || 'Request failed';
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const parsed = (await ctx.json()) as { error?: string };
        if (parsed?.error) msg = parsed.error;
      } catch {
        // ignore JSON parse errors
      }
    }
    throw new Error(msg);
  }
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String(data.error));
  }
  return data as T;
}

export async function invokeGameAction(
  payload: Record<string, unknown>
): Promise<GameActionResponse> {
  return invokeFunction<GameActionResponse>('game-action', payload);
}

export async function invokeAdminApi<T = Record<string, unknown>>(
  payload: Record<string, unknown>
): Promise<T> {
  return invokeFunction<T>('admin-api', payload);
}

export async function fetchWordsFromSupabase(): Promise<WordEntry[] | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  const { data, error } = await supabase.from('words').select('*');
  if (error || !data || data.length === 0) return null;
  return data.map((row) => ({
    id: String(row.id),
    word: String(row.word),
    category: String(row.category),
    hint: String(row.hint),
    relatedWord: String(row.related_word || row.word),
    alternativeSpellings: Array.isArray(row.alternative_spellings)
      ? row.alternative_spellings
      : [],
    isActive: Boolean(row.is_active),
  }));
}

export async function fetchPublicRoomsFromSupabase(): Promise<PublicRoomSummary[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('rooms')
    .select('room_code, room_name, phase, public_state')
    .eq('visibility', 'public')
    .gte('updated_at', cutoff)
    .order('updated_at', { ascending: false })
    .limit(20);

  if (error || !data) return [];

  return data
    .map((row) => {
      const st = row.public_state as OnlineRoomSnapshot;
      const players = st.players || [];
      const connectedCount = players.filter((p) => p.isConnected !== false).length;
      if (connectedCount === 0) return null;
      const host = players.find((p) => p.id === st.hostId);
      return {
        roomCode: String(row.room_code),
        roomName: String(row.room_name || st.roomName),
        hostName: host?.displayName || 'Host',
        gameMode: st.settings?.gameMode || 'classic',
        playerCount: players.filter((p) => !p.isSpectator).length,
        spectatorCount: players.filter((p) => p.isSpectator).length,
        phase: st.phase,
      } satisfies PublicRoomSummary;
    })
    .filter((item): item is PublicRoomSummary => item !== null);
}

export async function fetchGlobalLeaderboard(): Promise<CloudLeaderboardEntry[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('leaderboard_entries')
    .select('*')
    .order('points', { ascending: false })
    .order('wins', { ascending: false })
    .limit(20);

  if (error || !data) return [];
  return data.map((row) => ({
    playerKey: String(row.player_key),
    displayName: String(row.display_name),
    avatarId: String(row.avatar_id || 'default'),
    points: Number(row.points || 0),
    wins: Number(row.wins || 0),
    gamesPlayed: Number(row.games_played || 0),
  }));
}

export async function fetchRoomMessages(roomCode: string): Promise<ChatMessage[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('room_messages')
    .select('*')
    .eq('room_code', roomCode)
    .order('created_at', { ascending: true })
    .limit(60);

  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    senderId: String(row.sender_id),
    senderName: String(row.sender_name),
    text: String(row.text),
    isSystem: Boolean(row.is_system),
    timestamp: Number(row.created_at),
  }));
}

export function subscribeToSupabaseRoom(
  roomCode: string,
  myPlayerId: string,
  handlers: {
    onRoomUpdate: (room: OnlineRoomSnapshot) => void;
    onChatMessage: (msg: ChatMessage) => void;
    onReaction: (reaction: EmojiReactionEvent) => void;
    onRtcSignal: (fromPlayerId: string, signal: Record<string, unknown>) => void;
    onStatusChange: (status: 'connected' | 'reconnecting') => void;
  }
): RealtimeChannel | null {
  if (!supabase || !isSupabaseConfigured) return null;

  const channel = supabase
    .channel(`oniro-room:${roomCode}`, {
      config: {
        broadcast: { self: true },
      },
    })
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'rooms',
        filter: `room_code=eq.${roomCode}`,
      },
      (payload) => {
        const nextRow = payload.new as { public_state?: OnlineRoomSnapshot };
        if (nextRow?.public_state) {
          handlers.onRoomUpdate(nextRow.public_state);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'room_messages',
        filter: `room_code=eq.${roomCode}`,
      },
      (payload) => {
        const row = payload.new as Record<string, unknown>;
        if (row && row.id) {
          handlers.onChatMessage({
            id: String(row.id),
            senderId: String(row.sender_id),
            senderName: String(row.sender_name),
            text: String(row.text),
            isSystem: Boolean(row.is_system),
            timestamp: Number(row.created_at),
          });
        }
      }
    )
    .on('broadcast', { event: 'reaction' }, (payload) => {
      const rx = (payload.payload as { reaction?: EmojiReactionEvent })?.reaction;
      if (rx) handlers.onReaction(rx);
    })
    .on('broadcast', { event: 'rtc_signal' }, (payload) => {
      const data = payload.payload as {
        fromPlayerId?: string;
        targetPlayerId?: string;
        signal?: Record<string, unknown>;
      };
      if (
        data?.targetPlayerId === myPlayerId &&
        data.fromPlayerId &&
        data.signal
      ) {
        handlers.onRtcSignal(data.fromPlayerId, data.signal);
      }
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        handlers.onStatusChange('connected');
      } else if (
        status === 'CHANNEL_ERROR' ||
        status === 'TIMED_OUT' ||
        status === 'CLOSED'
      ) {
        handlers.onStatusChange('reconnecting');
      }
    });

  return channel;
}
