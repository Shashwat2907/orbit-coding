// Legacy preview identity. Native Next builds replace this module at build time.
export {getChatGPTUser as getWorkspaceUser, requireChatGPTUser as requireWorkspaceUser} from '@/app/chatgpt-auth';
export const legacyServiceDispatch = true;
export const independentRuntime = false;
