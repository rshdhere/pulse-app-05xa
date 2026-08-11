export type Message = {
  id: string;
  roomId: string;
  author: string;
  body: string;
  createdAt: string;
};

export type Room = {
  id: string;
  name: string;
  description: string;
};

const rooms: Room[] = [
  {
    id: "general",
    name: "General",
    description: "Say hello and hang out",
  },
  {
    id: "design",
    name: "Design",
    description: "UI, branding, and polish",
  },
  {
    id: "shipping",
    name: "Shipping",
    description: "Builds, deploys, and launches",
  },
];

const messages: Message[] = [
  {
    id: "seed-1",
    roomId: "general",
    author: "Lucent",
    body: "Welcome to Lucent Chat — pick a room and start talking.",
    createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
  },
  {
    id: "seed-2",
    roomId: "general",
    author: "Maya",
    body: "This is looking sharp already.",
    createdAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
  },
  {
    id: "seed-3",
    roomId: "design",
    author: "Kai",
    body: "Drop mockups or color ideas here.",
    createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
  },
];

function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function listRooms(): Room[] {
  return rooms.map((room) => ({ ...room }));
}

export function getRoom(roomId: string): Room | undefined {
  return rooms.find((room) => room.id === roomId);
}

export function listMessages(roomId: string, since?: string): Message[] {
  return messages
    .filter((message) => message.roomId === roomId)
    .filter((message) => (since ? message.createdAt > since : true))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((message) => ({ ...message }));
}

export function createMessage(
  roomId: string,
  author: string,
  body: string
): Message | null {
  if (!getRoom(roomId)) return null;

  const trimmedAuthor = author.trim().slice(0, 32);
  const trimmedBody = body.trim().slice(0, 2000);
  if (!trimmedAuthor || !trimmedBody) return null;

  const message: Message = {
    id: createId(),
    roomId,
    author: trimmedAuthor,
    body: trimmedBody,
    createdAt: new Date().toISOString(),
  };

  messages.push(message);

  if (messages.length > 500) {
    messages.splice(0, messages.length - 500);
  }

  return { ...message };
}
