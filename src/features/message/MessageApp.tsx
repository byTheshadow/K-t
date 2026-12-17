import { useEffect, useState } from 'react';
import type { CharacterRecord, ChatRoomSetting, SessionRecord, WorldIdentity, WorldRecord } from '../../data/db';
import {
  clearOnlineSession,
  createOnlineSession,
  deleteOnlineSession,
  lastMessageForSession,
  listOnlineSessions,
} from '../../data/messageRepository';
import { getChatSettings, saveChatSettings } from '../../data/chatSettingsRepository';
import type { ContextScope } from '../../data/scopedRepository';
import { messageKind } from './messageKinds';
import { ChatRoom } from './ChatRoom';
import { ChatSettings } from './ChatSettings';
import { SvgIcon } from '../../components/SvgIcon';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import './message.css';

function glyphs(name: string) {
  const chars = [...name.replace(/\s+/g, '')];
  return [chars[0] || '世', chars[1] || '界'] as const;
}

function clock(ts: number) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function SessionRow({
  session,
  character,
  preview,
  onOpen,
}: {
  session: SessionRecord;
  character?: CharacterRecord;
  preview: string;
  onOpen: () => void;
}) {
  const url = useImageObjectUrl(session.worldId, character?.avatarMediaId, true);
  const title = session.title.trim() || character?.name || '线上';
  const sameName = title === character?.name;
  return (
    <button className="msg-row" type="button" onClick={onOpen}>
      <i className="msg-av">{url ? <img src={url} alt="" /> : <span>{(character?.name || title).slice(0, 1)}</span>}</i>
      <span className="msg-row-main">
        <b>{title}</b>
        {!sameName && character ? <em>{character.name}</em> : null}
        <span>{preview}</span>
      </span>
      <time>{clock(session.updatedAt)}</time>
    </button>
  );
}

export function MessageApp({
  world,
  identity,
  characters,
  onClose,
  onCharacters,
}: {
  world: WorldRecord;
  identity?: WorldIdentity;
  characters: CharacterRecord[];
  onClose: () => void;
  onCharacters?: (rows: CharacterRecord[]) => void;
}) {
  const title = glyphs(world.name);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pickId, setPickId] = useState(characters[0]?.id ?? '');
  const [windowTitle, setWindowTitle] = useState('');
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [scope, setScope] = useState<ContextScope | null>(null);
  const [settings, setSettings] = useState<ChatRoomSetting | null>(null);
  const active = sessions.find((item) => item.id === activeId);
  const activeCharacter = characters.find((item) => item.id === active?.characterId);

  async function refreshSessions() {
    const rows = await listOnlineSessions(world.id);
    setSessions(rows);
    const next: Record<string, string> = {};
    await Promise.all(
      rows.map(async (session) => {
        const last = await lastMessageForSession({
          worldId: world.id,
          characterId: session.characterId,
          conversationType: 'online',
          sessionId: session.id,
        });
        next[session.id] = last ? messageKind(last.kind).summarize(last) : '尚无消息';
      }),
    );
    setPreviews(next);
  }

  useEffect(() => {
    void refreshSessions();
  }, [world.id]);

  useEffect(() => {
    if (!active) {
      setScope(null);
      setSettings(null);
      setSettingsOpen(false);
      return;
    }
    let alive = true;
    void getChatSettings(world.id, active.characterId, active.id).then((nextSettings) => {
      if (!alive) return;
      setScope({
        worldId: world.id,
        characterId: active.characterId,
        conversationType: 'online',
        sessionId: active.id,
      });
      setSettings(nextSettings);
    });
    return () => {
      alive = false;
    };
  }, [world.id, active?.id, active?.characterId]);

  const back = () => {
    if (creating) {
      setCreating(false);
      return;
    }
    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    if (active) {
      setActiveId(null);
      void refreshSessions();
      return;
    }
    onClose();
  };

  async function makeWindow() {
    const character = characters.find((item) => item.id === pickId);
    if (!character) return;
    const session = await createOnlineSession(world.id, character.id, windowTitle.trim() || character.name);
    setWindowTitle('');
    setCreating(false);
    await refreshSessions();
    setActiveId(session.id);
  }

  return (
    <div className="msg-app" role="dialog" aria-modal="true" aria-label="信息">
      <div className="msg-grain" />
      <header className="msg-tb">
        <button className="msg-ib" type="button" onClick={back} aria-label={active || creating ? '返回' : '关闭'}>
          <SvgIcon name="back" />
        </button>
        <div className="msg-world">
          <span className="wn">
            <b>{title[0]}</b>
            <b>{title[1]}</b>
          </span>
          <small>{settingsOpen ? '聊天设置' : creating ? '新窗' : activeCharacter?.name ?? '信息'}</small>
        </div>
        <div className="msg-grp">
          {active && !settingsOpen ? (
            <button className="msg-ib" type="button" onClick={() => setSettingsOpen(true)} aria-label="这个聊天窗的设置">
              <SvgIcon name="gear" />
            </button>
          ) : !active && !creating ? (
            <button className="msg-ib" type="button" onClick={() => setCreating(true)} aria-label="新的聊天窗" disabled={!characters.length}>
              <SvgIcon name="plus" />
            </button>
          ) : null}
        </div>
      </header>
      {creating ? (
        <div className="msg-new">
          <p>选一个角色，再开一扇线上窗。同一个角色可以有很多扇。</p>
          <ul>
            {characters.map((character) => (
              <li key={character.id}>
                <button type="button" className={pickId === character.id ? 'is-on' : ''} onClick={() => setPickId(character.id)}>
                  {character.name}
                </button>
              </li>
            ))}
          </ul>
          <label>
            这一扇的名字
            <input value={windowTitle} maxLength={24} placeholder="可留空，默认用角色名" onChange={(event) => setWindowTitle(event.target.value)} />
          </label>
          <button type="button" className="msg-go" disabled={!pickId} onClick={() => void makeWindow()}>
            打开
          </button>
        </div>
      ) : active && settingsOpen && settings && activeCharacter && scope ? (
        <ChatSettings
          worldId={world.id}
          name={activeCharacter.name}
          settings={settings}
          onSave={async (patch) => {
            const next = await saveChatSettings(world.id, activeCharacter.id, active.id, patch);
            setSettings(next);
          }}
          onClear={async () => {
            await clearOnlineSession(scope);
            await refreshSessions();
          }}
          onDelete={async () => {
            await deleteOnlineSession(scope);
            setActiveId(null);
            setSettingsOpen(false);
            await refreshSessions();
          }}
        />
      ) : active && scope && settings && activeCharacter ? (
        <ChatRoom
          world={world}
          character={activeCharacter}
          identity={identity}
          scope={scope}
          settings={settings}
          onCharacter={(row) => {
            onCharacters?.(characters.map((item) => (item.id === row.id ? row : item)));
          }}
        />
      ) : active ? (
        <p className="msg-empty">正在打开这一扇窗…</p>
      ) : (
        <div className="msg-list">
          {characters.length === 0 ? <p className="msg-empty">这个世界还没有角色，无法开始对话。</p> : null}
          {characters.length > 0 && sessions.length === 0 ? (
            <button type="button" className="msg-empty-cta" onClick={() => setCreating(true)}>
              <b>还没有聊天窗</b>
              <span>点这里，或右上角加号，给一个角色开一扇。</span>
            </button>
          ) : null}
          {sessions.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              character={characters.find((item) => item.id === session.characterId)}
              preview={previews[session.id] ?? '…'}
              onOpen={() => setActiveId(session.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
