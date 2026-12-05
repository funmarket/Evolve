import type { LinkCursor } from './link.ts';

export type LinkRoomMessage = {
  id: string;
  alias: string;
  body: string;
  isMine: boolean;
  createdAt: string;
  expiresAt: string;
};

export type LinkRoomSendResult = LinkRoomMessage | { conflict: true } | { limit: true };

export interface LinkRoomDelivery {
  /** Internal only. Identity resolves actor and the feature owner issues room access. */
  read(actor: string, room: string, cursor?: LinkCursor): Promise<LinkRoomMessage[] | null>;
  send(actor: string, room: string, body: string, nonce: string): Promise<LinkRoomSendResult | null>;
}
