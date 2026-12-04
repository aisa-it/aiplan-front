import { InjectionKey } from 'vue';

// Загрузка комментария по id вместе с тем, на который он отвечает.
// Предоставляет блок комментариев: он знает задачу или документ.
export type LoadReplyComment = (commentId: string) => Promise<any>;

export const LOAD_REPLY_COMMENT_KEY: InjectionKey<LoadReplyComment> =
  Symbol('loadReplyComment');
