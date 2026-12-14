import { useEffect, useState } from 'react';
import type { CharacterRecord, ChatRoomSetting, WorldIdentity, WorldRecord } from '../../data/db';
import { ensureOnlineSession, lastMessageForSession } from '../../data/messageRepository';
import { getChatSettings, saveChatSettings } from '../../data/chatSettingsRepository';
import type { ContextScope } from '../../data/scopedRepository';
import { messageKind } from './messageKinds';
import { ChatRoom } from './ChatRoom';
import { ChatSettings } from './ChatSettings';
import { SvgIcon } from '../../components/SvgIcon';
import './message.css';

function glyphs(name: string) {
  const chars = [...name.replace(/\s+/g, '')];
  return [chars[0] || '世', chars[1] || '界'] as const;
}

export function MessageApp({
  world,
  identity,
  characters,
  onClose,
}: {
  world: WorldRecord;
  identity?: WorldIdentity;
  characters: CharacterRecord[];
  onClose: () => void;
}) {
  const title = glyphs(world.name);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const active = characters.find((item) => item.id === activeId);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [scope, setScope] = useState<ContextScope | null>(null);
  const [settings, setSettings] = useState<ChatRoomSetting | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.all(
      characters.map(async (character) => {
        const session = await ensureOnlineSession(world.id, character.id);
        const last = await lastMessageForSession({
          worldId: world.id,
          characterId: character.id,
          conversationType: 'online',
          sessionId: session.id,
        });
        return [character.id, last ? messageKind(last.kind).summarize(last) : '尚无消息'] as const;
      }),
    ).then((rows) => {
      if (!alive) return;
      setPreviews(Object.fromEntries(rows));
    });
    return () => {
      alive = false;
    };
  }, [characters, world.id]);

  useEffect(() => {
    if (!active) {
      setScope(null);
      setSettings(null);
      setSettingsOpen(false);
      return;
    }
    let alive = true;
    void Promise.all([ensureOnlineSession(world.id, active.id), getChatSettings(world.id, active.id)]).then(
      ([session, nextSettings]) => {
        if (!alive) return;
        setScope({
          worldId: world.id,
          characterId: active.id,
          conversationType: 'online',
          sessionId: session.id,
        });
        setSettings(nextSettings);
      },
    );
    return () => {
      alive = false;
    };
  }, [world.id, active?.id]);

  const back = () => {
    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    if (active) {
      setActiveId(null);
      return;
    }
    onClose();
  };

  return (
    <div className="msg-app" role="dialog" aria-modal="true" aria-label="信息">
      <div className="msg-grain" />
      <header className="msg-tb">
        <button className="msg-ib" type="button" onClick={back} aria-label={active ? '返回' : '关闭'}>
          <SvgIcon name="back" />
        </button>
        <div className="msg-world">
          <span className="wn">
            <b>{title[0]}</b>
            <b>{title[1]}</b>
          </span>
          <small>{settingsOpen ? '聊天设置' : active?.name ?? '信息'}</small>
        </div>
        <div className="msg-grp">
          {active && !settingsOpen ? (
            <button className="msg-ib" type="button" onClick={() => setSettingsOpen(true)} aria-label="这个聊天窗的设置">
              <SvgIcon name="gear" />
            </button>
          ) : null}
        </div>
      </header>
      {active && settingsOpen && settings ? (
        <ChatSettings
          name={active.name}
          settings={settings}
          onSave={async (patch) => {
            const next = await saveChatSettings(world.id, active.id, patch);
            setSettings(next);
          }}
        />
      ) : active && scope && settings ? (
        <ChatRoom world={world} character={active} identity={identity} scope={scope} settings={settings} />
      ) : active ? (
        <p className="msg-empty">正在打开这一扇窗…</p>
      ) : (
        <div className="msg-list">
          {characters.length === 0 ? <p className="msg-empty">这个世界还没有角色，无法开始对话。</p> : null}
          {characters.map((character) => (
            <button key={character.id} className="msg-row" type="button" onClick={() => setActiveId(character.id)}>
              <i className="msg-av" aria-hidden="true" />
              <span>
                <b>{character.name}</b>
                <span>{previews[character.id] ?? '…'}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
