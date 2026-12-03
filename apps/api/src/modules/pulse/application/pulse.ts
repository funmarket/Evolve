export interface PulseComment {
  id: string;
  body: string;
  createdAt: string;
  isMine: boolean;
}

export interface PulsePost extends PulseComment {
  reactionCount: number;
  commentCount: number;
  reacted: boolean;
  bookmarked: boolean;
}

export interface PulseCursor {
  createdAt: string;
  id: string;
}

export interface PulsePage<T> {
  items: T[];
  nextCursor: string | null;
}

export type PulseInteraction = 'reaction' | 'bookmark';

export interface Pulse {
  posts(actor: string, cursor: PulseCursor | null): Promise<PulsePage<PulsePost>>;
  post(actor: string, post: string): Promise<PulsePost | null>;
  createPost(actor: string, body: string): Promise<PulsePost | null>;
  removePost(actor: string, post: string): Promise<boolean>;
  comments(actor: string, post: string, cursor: PulseCursor | null): Promise<PulsePage<PulseComment> | null>;
  createComment(actor: string, post: string, body: string): Promise<PulseComment | null>;
  removeComment(actor: string, post: string, comment: string): Promise<boolean>;
  setInteraction(actor: string, post: string, kind: PulseInteraction, enabled: boolean): Promise<PulsePost | null>;
}
