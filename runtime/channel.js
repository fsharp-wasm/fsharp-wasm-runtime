/**
 * runtime/channel.js — BroadcastChannel: messages between the tabs and workers of one origin.
 *
 * A message is text (bytes travel as hex or base64).  The sender does not hear its own.
 */
export const open = (name, onMessage) => {
    const channel = new BroadcastChannel(name);
    channel.onmessage = (e) => onMessage(String(e.data));
    return channel;
};

export const post = (channel, message) => channel.postMessage(message);

export const close = (channel) => channel.close();
