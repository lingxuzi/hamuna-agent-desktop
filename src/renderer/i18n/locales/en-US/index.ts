// en-US translation bundle. ~230KB of JSON that is only needed when the picker
// is set to English, so i18n/index.ts imports this module dynamically. Keep
// the namespace keys in sync with the eager zh-CN bundle in i18n/index.ts.
import app from './app.json';
import chat from './chat.json';
import common from './common.json';
import launcher from './launcher.json';
import settings from './settings.json';
import task from './task.json';

export const enUSResources = { app, chat, common, launcher, settings, task } as const;
