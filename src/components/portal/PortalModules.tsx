import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  Activity,
  ArrowRight,
  CheckCheck,
  Download,
  Circle,
  FileText,
  FolderKanban,
  KeyRound,
  Maximize2,
  MessageCircle,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Users,
  UserRound,
  UserCheck,
  UserX,
  Trash2,
  X,
} from "lucide-react";
import type { SupabaseClient } from "@/integrations/store/compat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/store/client";
// @ts-ignore
import { connectRealtime } from "../../../freebuff-realtime/browser.js";
import {
  appRoles,
  canAccessModuleForUser,
  defaultModulePermissions,
  normalizeModulePermissions,
  moduleLabels,
  portalModules,
  roleLabels,
  type AppRole,
  type ModulePermissions,
} from "@/integrations/supabase/roles";
import type { Database } from "@/integrations/store/compat";
import type { PortalAuth } from "./auth-context";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Project = {
  id: string;
  name: string;
  customer_name: string;
  phone: string;
  location: string;
  crop: string;
  area_sqm: number | null;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

const projectStatuses = [
  ["lead", "سرنخ جدید"],
  ["quoting", "در حال برآورد"],
  ["contracted", "قرارداد شده"],
  ["building", "در حال ساخت"],
  ["delivered", "تحویل‌شده"],
  ["cancelled", "لغوشده"],
] as const;
const fa = (value: number) => new Intl.NumberFormat("fa-IR").format(value);
const faDate = (value: string) =>
  new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );

type StaffChatRow = {
  id: string;
  conversation_key: string;
  sender_id: string;
  sender_name: string;
  text: string | null;
  attachment_url: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  attachment_size: number | null;
  is_edited: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
};

type StaffChatDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & {
      staff_chat_messages: {
        Row: StaffChatRow;
        Insert: Omit<
          StaffChatRow,
          | "id"
          | "created_at"
          | "updated_at"
          | "is_edited"
          | "is_deleted"
          | "attachment_url"
          | "attachment_name"
          | "attachment_type"
          | "attachment_size"
        > & {
          id?: string;
          created_at?: string;
          updated_at?: string;
          is_edited?: boolean;
          is_deleted?: boolean;
          attachment_url?: string | null;
          attachment_name?: string | null;
          attachment_type?: string | null;
          attachment_size?: number | null;
        };
        Update: Partial<Omit<StaffChatRow, "id" | "created_at" | "sender_id" | "conversation_key">>;
        Relationships: [];
      };
    };
  };
};

const staffChatClient = supabase as unknown as SupabaseClient<StaffChatDatabase>;

type ChatMessage = {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
  isEdited: boolean;
  isDeleted: boolean;
  attachment?: { name: string; type: string; url: string; size: number; downloadUrl?: string };
};

function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  if (
    typeof message["id"] !== "string" ||
    typeof message["authorId"] !== "string" ||
    typeof message["authorName"] !== "string" ||
    typeof message["text"] !== "string" ||
    typeof message["createdAt"] !== "string" ||
    typeof message["isEdited"] !== "boolean" ||
    typeof message["isDeleted"] !== "boolean"
  ) {
    return false;
  }
  if (message["attachment"] === undefined) return true;
  if (typeof message["attachment"] !== "object" || message["attachment"] === null) return false;
  const attachment = message["attachment"] as Record<string, unknown>;
  return (
    typeof attachment['name'] === "string" &&
    typeof attachment['type'] === "string" &&
    typeof attachment['url'] === "string" &&
    typeof attachment['size'] === "number"
  );
}

function isStaffChatRow(value: unknown): value is StaffChatRow {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row['id'] === "string" &&
    typeof row['conversation_key'] === "string" &&
    typeof row['sender_id'] === "string" &&
    typeof row['sender_name'] === "string" &&
    (typeof row['text'] === "string" || row['text'] === null) &&
    (typeof row['attachment_url'] === "string" || row['attachment_url'] === null) &&
    (typeof row['attachment_name'] === "string" || row['attachment_name'] === null) &&
    (typeof row['attachment_type'] === "string" || row['attachment_type'] === null) &&
    (typeof row['attachment_size'] === "number" || row['attachment_size'] === null) &&
    typeof row['is_edited'] === "boolean" &&
    typeof row['is_deleted'] === "boolean" &&
    typeof row['created_at'] === "string"
  );
}

function describeChatError(cause: unknown): string {
  const e = cause as { message?: string; error?: string; statusCode?: string | number; status?: number } | null;
  const raw = (e?.message || e?.error || (typeof cause === "string" ? cause : "") || "").trim();
  const lower = raw.toLowerCase();
  const status = Number(e?.statusCode ?? e?.status ?? 0);
  let friendly = "ارسال فایل انجام نشد";
  if (lower.includes("row-level security") || lower.includes("violates row") || status === 403) friendly = "دسترسی شما به این گفت‌وگو مجاز نیست";
  else if (status === 413 || lower.includes("maximum") || lower.includes("too large")) friendly = "حجم فایل از حد مجاز (۱۵ مگابایت) بیشتر است";
  else if (lower.includes("jwt") || lower.includes("expired") || status === 401) friendly = "نشست شما منقضی شده؛ خارج و دوباره وارد شوید";
  else if (lower.includes("mime") || lower.includes("not allowed")) friendly = "نوع این فایل مجاز نیست";
  else if (lower.includes("failed to fetch") || lower.includes("networkerror") || lower.includes("load failed")) friendly = "ارتباط با سرور قطع شد؛ فیلترشکن یا اینترنت را بررسی کنید";
  return raw && !friendly.includes(raw) ? `${friendly} (${raw})` : friendly;
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("") || "؟";
}

function formatFileSize(size: number) {
  return `${new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(size / (1024 * 1024))} مگابایت`;
}

function StaffChat({ onClose }: { onClose: () => void }) {
  const [messagesByConversation, setMessagesByConversation] = useState<Record<string, ChatMessage[]>>({});
  const [members, setMembers] = useState<
    { id: string; name: string; username: string; avatarUrl?: string }[]
  >([]);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [activeConversation, setActiveConversation] = useState<string>("general");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [loadedConversationKey, setLoadedConversationKey] = useState("");
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [editingMessage, setEditingMessage] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState("");
  const [user, setUser] = useState<{ id: string; name: string; avatarUrl?: string } | null>(null);
  const [channel, setChannel] = useState<ReturnType<typeof supabase.channel> | null>(null);
  const reloadMessagesRef = useRef<() => void>(() => {});
  const [connecting, setConnecting] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const conversationKey =
    activeConversation === "general" || !user
      ? "general"
      : `dm-${[user.id, activeConversation].sort().join("-")}`;
  const cacheKey =
    activeConversation === "general" || !user
      ? "staff_chat_general"
      : `staff_chat_dm_${conversationKey}`;
  const messages = messagesByConversation[conversationKey] ?? [];
  const activeMember = members.find((member) => member.id === activeConversation);
  const visibleMessages = messages.filter((message) =>
    !searchQuery.trim() || message.text.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase()),
  );

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data, error: userError }) => {
      if (!active) return;
      if (userError) {
        console.error("Unable to identify staff chat user.", userError);
        setError("برای استفاده از گفت‌وگوی پرسنل، دوباره وارد حساب شوید.");
        setConnecting(false);
        return;
      }
      if (!data.user) {
        setError("برای استفاده از گفت‌وگوی پرسنل، وارد حساب شوید.");
        setConnecting(false);
        return;
      }
      const metadata = data.user.user_metadata;
      const legacyPhoto = metadata?.["profile_photo"];
      setUser({
        id: data.user.id,
        name:
          (typeof metadata?.['display_name'] === "string" && metadata['display_name']) ||
          (typeof metadata?.['full_name'] === "string" && metadata['full_name']) ||
          data.user.email ||
          "همکار",
        ...(typeof legacyPhoto === "string" && legacyPhoto.startsWith("data:image/")
          ? { avatarUrl: legacyPhoto }
          : {}),
      });
      void supabase
        .from("profiles")
        .select("user_id,display_name,username,avatar_path")
        .eq("status", "active")
        .order("display_name", { ascending: true })
        .then(async ({ data: profiles, error: profileError }) => {
          if (!active) return;
          if (profileError) {
            console.error("Unable to load staff chat colleagues.", profileError);
            setError("فهرست همکاران برای گفت‌وگو بارگیری نشد.");
            return;
          }
          const enrichedProfiles = await Promise.all(
            (profiles ?? []).map(async (profile: any) => {
              if (!profile.avatar_path) return { ...profile, avatarUrl: "" };
              const { data: signedPhoto, error: photoError } = await supabase.storage
                .from("profile-photos")
                .createSignedUrl(profile.avatar_path, 60 * 60 * 24);
              if (photoError) {
                console.error("Unable to sign a staff chat profile photo.", photoError);
                return { ...profile, avatarUrl: "" };
              }
              return { ...profile, avatarUrl: signedPhoto.signedUrl };
            }),
          );
          if (!active) return;
          const ownProfile = enrichedProfiles.find((profile) => profile.user_id === data.user.id);
          if (ownProfile?.avatarUrl) {
            setUser((current) =>
              current ? { ...current, avatarUrl: ownProfile.avatarUrl } : current,
            );
          }
          setMembers(
            enrichedProfiles
              .filter((profile) => profile.user_id !== data.user.id)
              .map((profile) => ({
                id: profile.user_id,
                name: profile.display_name || profile.username || "همکار",
                username: profile.username || "",
                ...(profile.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}),
              })),
          );
        });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const updatePhoto = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail === "string") {
        setUser((current) =>
          current ? { ...current, avatarUrl: event.detail } : current,
        );
      }
    };
    window.addEventListener("portal-profile-photo-updated", updatePhoto);
    return () => window.removeEventListener("portal-profile-photo-updated", updatePhoto);
  }, []);

  useEffect(() => {
    if (!user) return;
    try {
      const cached: unknown = JSON.parse(window.localStorage.getItem(cacheKey) ?? "[]");
      if (!Array.isArray(cached)) throw new Error("Cached staff chat messages are invalid.");
      const restored = cached.filter(isChatMessage).slice(-100);
      setMessagesByConversation((current) => ({ ...current, [conversationKey]: restored }));
      setLoadedConversationKey(conversationKey);
    } catch (cause) {
      console.error("Unable to load cached staff conversation messages.", cause);
      setMessagesByConversation((current) => ({ ...current, [conversationKey]: [] }));
      setLoadedConversationKey(conversationKey);
      setError("پیام‌های ذخیره‌شدهٔ این گفت‌وگو بارگیری نشدند.");
    }
  }, [cacheKey, conversationKey, user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const connection = connectRealtime({
      room: "staff-chat",
      onMessage: (message: { type?: string; event?: string; data?: { conversationKey?: string }; members?: { userId: string }[] }) => {
        if (!active) return;
        if (message.type === "ready") {
          connection.presence({});
          reloadMessagesRef.current();
          return;
        }
        if (message.type === "presence") {
          const ids = Array.from(new Set((message.members ?? []).map((member) => member.userId).filter(Boolean)));
          setOnlineUsers(ids);
          return;
        }
        if (message.type === "broadcast" && message.event === "chat-message") {
          const incomingKey = message.data?.conversationKey;
          if (!incomingKey || incomingKey === conversationKey) reloadMessagesRef.current();
          return;
        }
      },
      onStatus: (status: string) => {
        if (!active) return;
        if (status === "connected") setConnecting(false);
      },
    });
    return () => {
      active = false;
      connection.close();
      setOnlineUsers([]);
    };
  }, [user, conversationKey]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const messageChannel = supabase.channel(
      activeConversation === "general" ? "staff-chat" : conversationKey,
    );
    const appendRow = async (value: unknown) => {
      if (!isStaffChatRow(value)) return;
      let message: ChatMessage;
      try {
        message = await hydrateStaffChatMessage(value);
      } catch (cause) {
        console.error("Unable to process a realtime staff chat message.", cause);
        setError("نمایش پیام تازه دریافت‌شده انجام نشد.");
        return;
      }
      if (!active) return;
      setMessagesByConversation((current) => {
        const existing = current[conversationKey] ?? [];
        const index = existing.findIndex((item) => item.id === message.id);
        if (index < 0) return { ...current, [conversationKey]: [...existing, message].slice(-100) };
        const updated = [...existing];
        updated[index] = message;
        return { ...current, [conversationKey]: updated };
      });
    };

    messageChannel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "staff_chat_messages",
        filter: `conversation_key=eq.${conversationKey}`,
      },
      (payload) => {
        if (payload.eventType !== "DELETE") void appendRow(payload.new);
      },
    );
    const loadMessages = () => {
      if (!active) return;
      void Promise.resolve(
        staffChatClient
          .from("staff_chat_messages")
          .select("*")
          .eq("conversation_key", conversationKey)
          .order("created_at", { ascending: false })
          .limit(100),
      )
        .then(async ({ data, error: loadError }: { data: unknown; error: { message: string } | null }) => {
          if (!active) return;
          if (loadError) {
            console.error("Unable to load staff chat messages.", loadError);
            setError("پیام‌های گفتگو بارگیری نشدند.");
            return;
          }
          try {
            const restored = await Promise.all(((data ?? []) as any[]).reverse().map((row: any) => hydrateStaffChatMessage(row)));
            if (!active) return;
            setMessagesByConversation((current) => {
              const byId = new Map((current[conversationKey] ?? []).map((item) => [item.id, item]));
              for (const item of restored) byId.set(item.id, item);
              return { ...current, [conversationKey]: [...byId.values()].slice(-100) };
            });
          } catch (cause) {
            console.error("Unable to prepare staff chat history.", cause);
            if (active) setError("آماده‌سازی پیام‌های گفتگو انجام نشد.");
          }
        })
        .catch((cause: unknown) => {
          console.error("Unable to load staff chat history.", cause);
          if (active) setError("پیام‌های گفتگو بارگیری نشدند.");
        });
    };
    reloadMessagesRef.current = loadMessages;

    messageChannel.subscribe((status) => {
      if (!active) return;
      if (status === "SUBSCRIBED") {
        setChannel(messageChannel);
        setConnecting(false);
        loadMessages();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        setConnecting(false);
        setError("اتصال زندهٔ این گفتگو برقرار نشد.");
      }
    });

    setChannel(null);
    setConnecting(true);
    return () => {
      active = false;
      setChannel(null);
      void supabase.removeChannel(messageChannel);
    };
  }, [activeConversation, conversationKey, user]);

  useEffect(() => {
    if (!user || loadedConversationKey !== conversationKey) return;
    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(messages.slice(-100)));
    } catch (cause) {
      console.error("Unable to cache staff conversation messages.", cause);
      setError("ذخیرهٔ محلی پیام‌های این گفت‌وگو ممکن نشد.");
    }
  }, [cacheKey, conversationKey, loadedConversationKey, messages, user]);

  useEffect(() => {
    if (scrollElement) scrollElement.scrollTop = scrollElement.scrollHeight;
  }, [conversationKey, messages, scrollElement]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || (!draft.trim() && !attachment) || loadedConversationKey !== conversationKey) return;
    setSending(true);
    setError("");
    let uploadedPath: string | null = null;
    try {
      if (attachment) {
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const expiresAt = sessionData.session?.expires_at ?? 0;
          if (!sessionData.session || expiresAt - Math.floor(Date.now() / 1000) < 60) {
            const { error: refreshError } = await supabase.auth.refreshSession();
            if (refreshError) throw new Error(`نشست کاربری منقضی شده؛ دوباره وارد شوید. (${refreshError.message})`);
          }
          const dot = attachment.name.lastIndexOf(".");
          const ext = dot > 0 ? attachment.name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) : "";
          const base = (dot > 0 ? attachment.name.slice(0, dot) : attachment.name).replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "file";
          const safeName = ext ? `${base}.${ext}` : base;
          const path = `${conversationKey}/${user.id}-${crypto.randomUUID()}-${safeName}`;
          const { error: uploadError } = await supabase.storage
            .from("staff-chat")
            .upload(path, attachment, { upsert: false, contentType: attachment['type'] || "application/octet-stream" });
          if (uploadError) throw uploadError;
          uploadedPath = path;
          const { data, error: urlError } = await supabase.storage
            .from("staff-chat")
            .createSignedUrl(path, 60 * 60 * 24 * 7);
          if (urlError) throw urlError;
          const { data: row, error: insertError } = await staffChatClient
            .from("staff_chat_messages")
            .insert({
              conversation_key: conversationKey,
              sender_id: user.id,
              sender_name: user.name,
              text: draft.trim() || null,
              attachment_url: path,
              attachment_name: attachment.name,
              attachment_type: attachment['type'] || "application/octet-stream",
              attachment_size: attachment.size,
            })
            .select("*")
            .single();
          if (insertError) {
            const { error: cleanupError } = await supabase.storage.from("staff-chat").remove([path]);
            if (cleanupError) {
              console.error("Unable to remove an attachment for a failed message.", cleanupError);
            }
            uploadedPath = null;
            throw insertError;
          }
          uploadedPath = null;
          const hydrated = await hydrateStaffChatMessage(row, data.signedUrl);
          setMessagesByConversation((current) => {
            const existing = current[conversationKey] ?? [];
            if (existing.some((item) => item.id === hydrated.id)) return current;
            return { ...current, [conversationKey]: [...existing, hydrated].slice(-100) };
          });
          void fetch("/api/realtime/publish", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ room: "staff-chat", event: "chat-message", data: { conversationKey } }),
          }).catch((cause) => console.error("Unable to publish chat message.", cause));
          setDraft("");
          setAttachment(null);
          return;
        } catch (cause) {
          console.error("Unable to upload a staff chat attachment.", cause);
          if (uploadedPath) {
            const { error: cleanupError } = await supabase.storage
              .from("staff-chat")
              .remove([uploadedPath]);
            if (cleanupError) console.error("Unable to remove an orphaned staff chat attachment.", cleanupError);
            uploadedPath = null;
          }
          setError(describeChatError(cause));
          return;
        }
      }

      const message: ChatMessage = {
        id: crypto.randomUUID(),
        authorId: user.id,
        authorName: user.name,
        text: draft.trim(),
        createdAt: new Date().toISOString(),
        isEdited: false,
        isDeleted: false,
      };
      const { data: row, error: insertError } = await staffChatClient
        .from("staff_chat_messages")
        .insert({
          conversation_key: conversationKey,
          sender_id: user.id,
          sender_name: user.name,
          text: message.text,
        })
        .select("*")
        .single();
      if (insertError) throw insertError;
      const persistedMessage = await hydrateStaffChatMessage(row);
      setMessagesByConversation((current) => {
        const existing = current[conversationKey] ?? [];
        if (existing.some((item) => item.id === persistedMessage.id)) return current;
        return { ...current, [conversationKey]: [...existing, persistedMessage].slice(-100) };
      });
      void fetch("/api/realtime/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ room: "staff-chat", event: "chat-message", data: { conversationKey } }),
      }).catch((cause) => console.error("Unable to publish chat message.", cause));
      setDraft("");
      setAttachment(null);
    } catch (cause) {
      console.error("Unable to send a staff chat message.", cause);
      setError(
        cause instanceof Error
          ? cause.message
          : "ارسال پیام انجام نشد؛ دسترسی گفت‌وگو یا بارگذاری فایل را بررسی کنید.",
      );
    } finally {
      setSending(false);
    }
  }

  async function hydrateStaffChatMessage(row: StaffChatRow, signedUrl?: string): Promise<ChatMessage> {
    let url = signedUrl ?? row['attachment_url'] ?? "";
    if (row['attachment_url'] && !row['is_deleted'] && !signedUrl) {
      const { data, error: urlError } = await supabase.storage
        .from("staff-chat")
        .createSignedUrl(row['attachment_url'], 60 * 60 * 24 * 7);
      if (urlError) {
        console.error("Unable to create a signed staff chat attachment URL.", urlError);
        url = "";
      } else {
        url = data.signedUrl;
      }
    }
    let downloadUrl = "";
    if (row['attachment_url'] && !row['is_deleted']) {
      const { data: dl } = await supabase.storage
        .from("staff-chat")
        .createSignedUrl(row['attachment_url'], 60 * 60 * 24 * 7, { download: row['attachment_name'] || true });
      downloadUrl = dl?.signedUrl ?? "";
    }
    return {
      id: row['id'],
      authorId: row['sender_id'],
      authorName: row['sender_name'],
      text: row['is_deleted'] ? "" : row['text'] ?? "",
      createdAt: row['created_at'],
      isEdited: row['is_edited'],
      isDeleted: row['is_deleted'],
      ...(!row['is_deleted'] && row['attachment_url'] && row['attachment_name'] && row['attachment_type']
        ? {
            attachment: {
              name: row['attachment_name'],
              type: row['attachment_type'],
              url,
              downloadUrl,
              size: row['attachment_size'] ?? 0,
            },
          }
        : {}),
    };
  }

  function downloadAttachment(name: string, url: string, downloadUrl?: string) {
    const link = document.createElement("a");
    link.href = downloadUrl || url;
    link.download = name;
    link.rel = "noopener";
    if (!downloadUrl) link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function saveEditedMessage(messageId: string) {
    const text = editDraft.trim();
    if (!text) {
      setError("متن پیام نمی‌تواند خالی باشد.");
      return;
    }
    const { error: updateError } = await staffChatClient
      .from("staff_chat_messages")
      .update({ text, is_edited: true })
      .eq("id", messageId);
    if (updateError) {
      console.error("Unable to edit a staff chat message.", updateError);
      setError("ویرایش پیام انجام نشد.");
      return;
    }
    setEditingMessage(null);
    setError("");
  }

  async function deleteMessage(messageId: string) {
    if (!window.confirm("این پیام حذف شود؟")) return;
    const { error: deleteError } = await staffChatClient
      .from("staff_chat_messages")
      .update({ is_deleted: true })
      .eq("id", messageId);
    if (deleteError) {
      console.error("Unable to delete a staff chat message.", deleteError);
      setError("حذف پیام انجام نشد.");
    }
  }

  function openConversation(id: string) {
    setError("");
    setAttachment(null);
    setDraft("");
    setEditingMessage(null);
    setSearchQuery("");
    setSearchOpen(false);
    setActiveConversation(id);
    setMobileChatOpen(true);
  }

  async function refreshMessages() {
    if (!user || loadedConversationKey !== conversationKey) return;
    setRefreshing(true);
    setError("");
    try {
      const { data, error: loadError } = await staffChatClient
        .from("staff_chat_messages")
        .select("*")
        .eq("conversation_key", conversationKey)
        .order("created_at", { ascending: false })
        .limit(100);
      if (loadError) throw loadError;
      const restored = await Promise.all(
        (data ?? []).reverse().map((row: any) => hydrateStaffChatMessage(row)),
      );
      setMessagesByConversation((current) => {
        const byId = new Map((current[conversationKey] ?? []).map((item) => [item.id, item]));
        for (const item of restored) byId.set(item.id, item);
        return { ...current, [conversationKey]: [...byId.values()].slice(-100) };
      });
    } catch (cause) {
      console.error("Unable to refresh staff chat messages.", cause);
      setError("بروزرسانی پیام‌ها انجام نشد.");
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-gradient-to-l from-primary/10 via-card to-card px-3 py-3">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <MessageCircle className="size-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold">چت سازمانی کیان کشت</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">گفت‌وگوی عمومی و خصوصی</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Circle className={`size-2 fill-current ${onlineUsers.length ? "text-emerald-500" : "text-muted-foreground/40"}`} />
            {connecting ? "اتصال…" : `${fa(onlineUsers.length)} آنلاین`}
          </span>
          <button
            type="button"
            aria-label="بستن چت سازمانی"
            className="rounded-lg p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            onClick={onClose}
          >
            <X className="size-4" />
          </button>
        </div>
      </header>
      {error && (
        <p role="alert" className="border-b border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[280px_minmax(0,1fr)]">
        <aside className={`${mobileChatOpen ? "hidden md:flex" : "flex"} min-h-0 flex-col border-b border-border bg-secondary/20 md:border-b-0 md:border-l`}>
          <div className="border-b border-border px-4 py-3">
            <p className="text-xs font-semibold text-muted-foreground">گفتگوها</p>
          </div>
          <button
            type="button"
            onClick={() => openConversation("general")}
            className={`flex w-full items-center gap-3 border-b border-border/70 px-4 py-3 text-right transition hover:bg-secondary/70 ${
              activeConversation === "general" ? "bg-primary/10 text-primary" : ""
            }`}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Users className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">گفت‌وگوی عمومی شرکت</span>
              <span className="mt-1 block text-xs text-muted-foreground">همهٔ پرسنل</span>
            </span>
            <span className={`size-2 rounded-full ${onlineUsers.length ? "bg-emerald-500" : "bg-muted-foreground/30"}`} />
          </button>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {members.length === 0 ? (
              <p className="px-4 py-5 text-center text-xs leading-5 text-muted-foreground">
                {connecting ? "در حال بارگیری همکاران…" : "همکاری برای نمایش پیدا نشد."}
              </p>
            ) : (
              members.map((member) => {
                const isOnline = onlineUsers.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => openConversation(member.id)}
                    className={`flex w-full items-center gap-2 border-b border-border/50 px-3 py-3 text-right transition hover:bg-secondary/70 ${
                      activeConversation === member.id ? "bg-primary/10 text-primary" : ""
                    }`}
                  >
                    <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-muted-foreground">
                      {member.avatarUrl ? (
                        <img src={member.avatarUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <UserRound className="size-5" />
                      )}
                      <span className={`absolute bottom-0 left-0 size-2.5 rounded-full border-2 border-card ${isOnline ? "bg-emerald-500" : "bg-muted-foreground/30"}`} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{member.name}</span>
                      <span className="mt-1 block truncate text-[10px] text-muted-foreground">{isOnline ? "آنلاین" : "خصوصی"}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>
        <div className={`${mobileChatOpen ? "flex" : "hidden md:flex"} min-h-0 min-w-0 flex-col`}>
          <header className="flex min-h-[56px] shrink-0 items-center gap-2 border-b border-border px-3 py-2">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-9 shrink-0 md:hidden"
              aria-label="بازگشت به فهرست گفتگوها"
              onClick={() => setMobileChatOpen(false)}
            >
              <ArrowRight className="size-4" />
            </Button>
            <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary/10 text-primary">
              {activeMember?.avatarUrl ? (
                <img src={activeMember.avatarUrl} alt="" className="size-full object-cover" />
              ) : activeMember ? (
                <UserRound className="size-5" />
              ) : (
                <Users className="size-5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">
                {activeMember?.name ?? "گفت‌وگوی عمومی شرکت"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {activeMember
                  ? onlineUsers.includes(activeMember.id) ? "آنلاین" : "آفلاین · گفت‌وگوی مستقیم"
                  : "همهٔ پرسنل سازمان"}
              </p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 shrink-0"
              aria-label="بروزرسانی پیام‌ها"
              disabled={refreshing || connecting}
              onClick={() => void refreshMessages()}
            >
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 shrink-0"
              aria-label={searchOpen ? "بستن جست‌وجو" : "جست‌وجو در پیام‌ها"}
              onClick={() => {
                setSearchOpen((current) => !current);
                setSearchQuery("");
              }}
            >
              <Search className="size-4" />
            </Button>
          </header>
          {searchOpen && (
            <div className="shrink-0 border-b border-border bg-card p-2">
              <Input
                autoFocus
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="جست‌وجو در پیام‌های این گفتگو…"
                aria-label="جست‌وجو در پیام‌ها"
                className="h-9 text-xs"
              />
            </div>
          )}
          <div
            ref={setScrollElement}
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-secondary/20 p-3"
            aria-live="polite"
          >
            {loadedConversationKey !== conversationKey || visibleMessages.length === 0 ? (
              <div className="m-auto max-w-xs text-center">
                <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                  {activeMember ? <UserRound className="size-6" /> : <Users className="size-6" />}
                </div>
                <p className="mt-4 font-semibold">
                  {loadedConversationKey !== conversationKey
                    ? "در حال بارگیری پیام‌ها…"
                    : searchQuery
                      ? "پیامی مطابق جست‌وجو پیدا نشد."
                      : "گفت‌وگو را شروع کنید"}
                </p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {activeMember ? `پیام خصوصی برای ${activeMember.name} بنویسید.` : "پیام شما برای همهٔ همکاران ارسال می‌شود."}
                </p>
              </div>
            ) : (
              visibleMessages.map((message) => {
                const ownMessage = message.authorId === user?.id;
                const authorAvatar = ownMessage
                  ? user?.avatarUrl
                  : members.find((member) => member.id === message.authorId)?.avatarUrl;
                return (
                  <div
                    key={message.id}
                    className={`flex max-w-full items-end gap-2 ${ownMessage ? "self-start" : "self-end"}`}
                  >
                    {authorAvatar ? (
                      <img
                        src={authorAvatar}
                        alt=""
                        className="size-7 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          ownMessage ? "bg-[#1e3a2b] text-white" : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {initials(message.authorName)}
                      </span>
                    )}
                    <article
                      className={`max-w-[min(80%,300px)] rounded-2xl px-3 py-2.5 shadow-sm ${
                        ownMessage
                          ? "rounded-tr-sm bg-[#1e3a2b] text-white"
                          : "rounded-tl-sm border border-border bg-card text-foreground"
                      }`}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[11px] font-bold">{ownMessage ? "شما" : message.authorName}</span>
                        <time className="text-[10px] opacity-70">
                          {new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" }).format(new Date(message.createdAt))}
                        </time>
                        {message.isEdited && !message.isDeleted && (
                          <span className="text-[9px] opacity-70">(ویرایش شده)</span>
                        )}
                        {ownMessage && <CheckCheck className="size-3 opacity-80" aria-label="ارسال شد" />}
                        {ownMessage && !message.isDeleted && (
                          <span className="mr-auto flex gap-1">
                            <button
                              type="button"
                              aria-label="ویرایش پیام"
                              className="rounded p-1 opacity-70 transition hover:bg-white/10 hover:opacity-100"
                              onClick={() => {
                                setEditingMessage(message.id);
                                setEditDraft(message.text);
                              }}
                            >
                              <Pencil className="size-3" />
                            </button>
                            <button
                              type="button"
                              aria-label="حذف پیام"
                              className="rounded p-1 opacity-70 transition hover:bg-white/10 hover:opacity-100"
                              onClick={() => void deleteMessage(message.id)}
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </span>
                        )}
                      </div>
                      {message.isDeleted ? (
                        <p className="text-xs italic opacity-75">این پیام حذف شد</p>
                      ) : editingMessage === message.id ? (
                        <div className="space-y-2">
                          <textarea
                            autoFocus
                            value={editDraft}
                            onChange={(event) => setEditDraft(event.target.value)}
                            maxLength={2000}
                            aria-label="ویرایش متن پیام"
                            className="min-h-16 w-full resize-y rounded-lg border border-white/30 bg-white/10 p-2 text-xs text-inherit outline-none placeholder:text-white/60"
                          />
                          <div className="flex justify-end gap-2">
                            <button type="button" className="text-[10px] opacity-80" onClick={() => setEditingMessage(null)}>
                              انصراف
                            </button>
                            <button type="button" className="text-[10px] font-bold" onClick={() => void saveEditedMessage(message.id)}>
                              ذخیره
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {message.text && <p className="whitespace-pre-wrap break-words text-xs leading-5">{message.text}</p>}
                          {message.attachment && (
                            message.attachment.type.startsWith("image/") && message.attachment['url'] ? (
                              <button
                                type="button"
                                className="group relative mt-2 block max-w-full overflow-hidden rounded-xl"
                                onClick={() => setLightboxUrl(message.attachment?.url ?? "")}
                                aria-label={`نمایش تصویر ${message.attachment.name}`}
                              >
                                <img
                                  src={message.attachment.url}
                                  alt={message.attachment.name}
                                  className="max-h-44 max-w-full rounded-xl object-cover"
                                />
                                <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/25 group-hover:opacity-100">
                                  <Maximize2 className="size-5" />
                                </span>
                              </button>
                            ) : null
                          )}
                          {message.attachment && message.attachment.type.startsWith("image/") && message.attachment['url'] && (
                            <div className="mt-1 flex gap-3 text-[10px] font-semibold">
                              <a href={message.attachment.url} target="_blank" rel="noopener noreferrer" className="underline opacity-90">مشاهده</a>
                              <a href={message.attachment.downloadUrl || message.attachment.url} download={message.attachment.name} className="flex items-center gap-1 underline opacity-90">
                                <Download className="size-3" /> دریافت فایل
                              </a>
                            </div>
                          )}
                          {message.attachment && !(message.attachment.type.startsWith("image/") && message.attachment['url']) && (
                            (
                              <a
                                href={message.attachment['url'] || undefined}
                                target="_blank"
                                rel="noreferrer"
                                download={message.attachment.name}
                                className="mt-2 flex items-center gap-2 rounded-lg border border-border/70 bg-background/80 p-2 text-xs text-foreground hover:bg-secondary"
                              >
                                <FileText className="size-4 shrink-0 text-primary" />
                                <span className="min-w-0 flex-1 truncate">{message.attachment.name}</span>
                                <span className="shrink-0 text-[9px] text-muted-foreground">{formatFileSize(message.attachment.size)}</span>
                              </a>
                            )
                          )}
                          {message.attachment && !(message.attachment.type.startsWith("image/") && message.attachment['url']) && message.attachment.url && (
                            (
                              <a href={message.attachment.downloadUrl || message.attachment.url} download={message.attachment.name} className="mt-1 flex items-center gap-1 text-[10px] font-semibold underline opacity-90">
                                <Download className="size-3" /> دریافت فایل
                              </a>
                            )
                          )}
                        </>
                      )}
                    </article>
                  </div>
                );
              })
            )}
          </div>
          <form onSubmit={sendMessage} className="shrink-0 border-t border-border bg-card p-3">
        {attachment && (
          <div className="mb-3 flex items-center gap-2 rounded-lg bg-secondary/70 px-3 py-2 text-xs">
            <Paperclip className="size-4 text-primary" />
            <span className="min-w-0 flex-1 truncate">{sending ? "در حال ارسال… " : ""}{attachment.name}</span>
            <span className="text-muted-foreground">{fa(Math.max(1, Math.round(attachment['size'] / 1024)))} کیلوبایت</span>
            <button type="button" aria-label="حذف فایل پیوست" onClick={() => setAttachment(null)}>
              <X className="size-4" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <label className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border text-muted-foreground transition-transform hover:scale-105 hover:rotate-6 hover:bg-secondary hover:text-primary">
            <Paperclip className="size-4 text-[var(--lux-navy)]" />
            <span className="sr-only">پیوست فایل</span>
            <input
              type="file"
              accept="image/*,application/pdf,.pdf"
              className="sr-only"
              disabled={sending || loadedConversationKey !== conversationKey}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > 15 * 1024 * 1024) {
                  setError("حجم فایل پیوست نباید بیشتر از ۱۵ مگابایت باشد.");
                  return;
                }
                setError("");
                setAttachment(file);
              }}
            />
          </label>
          <textarea
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              event.currentTarget.style.height = "auto";
              event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 120)}px`;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={connecting ? "در حال اتصال به گفت‌وگو…" : "پیام خود را بنویسید…"}
            aria-label="متن پیام"
            rows={1}
            maxLength={2000}
            disabled={sending || loadedConversationKey !== conversationKey}
            className="max-h-32 min-h-10 flex-1 resize-y rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
          />
          <Button
            type="submit"
            size="icon"
            aria-label="ارسال پیام"
            disabled={
              sending ||
              loadedConversationKey !== conversationKey ||
              (!draft.trim() && !attachment)
            }
            className="size-10 shrink-0 rounded-xl"
          >
            <Send className="size-4" />
          </Button>
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">تصویر، PDF یا فایل تا ۱۵ مگابایت · Enter برای ارسال</p>
        </form>
        </div>
      </div>
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="پیش‌نمایش تصویر پیوست"
          onClick={() => setLightboxUrl("")}
        >
          <button
            type="button"
            className="absolute left-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="بستن پیش‌نمایش تصویر"
            onClick={() => setLightboxUrl("")}
          >
            <X className="size-5" />
          </button>
          <button
            type="button"
            className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-white/10 px-3 py-2 text-xs text-white hover:bg-white/20"
            onClick={(event) => {
              event.stopPropagation();
              downloadAttachment("image", lightboxUrl);
            }}
          >
            <Download className="size-4" /> دریافت
          </button>
          <img
            src={lightboxUrl}
            alt="پیش‌نمایش تصویر"
            className="max-h-full max-w-full rounded-lg object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </section>
  );
}

export function FloatingStaffChat() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const openChat = () => setOpen(true);
    window.addEventListener("portal-open-staff-chat", openChat);
    return () => window.removeEventListener("portal-open-staff-chat", openChat);
  }, []);

  return (
    <div className="portal-floating-chat print:hidden">
      {open && (
        <div
          className="fixed bottom-20 left-3 z-[70] h-[min(560px,calc(100dvh-6rem))] w-[min(760px,calc(100vw-1.5rem))] origin-bottom-left translate-y-0 scale-100 opacity-100 overflow-hidden rounded-2xl border border-border/60 bg-card/95 shadow-2xl backdrop-blur-md transition-all duration-200 sm:bottom-24 sm:left-6"
          aria-hidden={false}
        >
          <StaffChat onClose={() => setOpen(false)} />
        </div>
      )}
      <button
        type="button"
        aria-label={open ? "بستن چت" : "بازکردن چت"}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="btn-gradient fixed bottom-4 left-3 z-[70] inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-2 text-xs font-bold text-primary-foreground shadow-lg transition duration-300 hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 sm:bottom-6 sm:left-6"
      >
        <MessageCircle className="size-4" />
        <span>چت</span>
      </button>
    </div>
  );
}

function createProfilePhoto(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("خواندن تصویر انجام نشد."));
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("خواندن تصویر انجام نشد."));
        return;
      }
      const image = new Image();
      image.onerror = () => reject(new Error("فایل تصویر معتبر نیست."));
      image.onload = () => {
        const scale = Math.min(1, 320 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("پردازش تصویر در این مرورگر ممکن نیست."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("پردازش تصویر در این مرورگر ممکن نیست."));
          },
          "image/jpeg",
          0.75,
        );
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function saveProfilePhoto(file: File, userId: string): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
    throw new Error("یک تصویر معتبر با حجم حداکثر ۵ مگابایت انتخاب کنید.");
  }
  const photo = await createProfilePhoto(file);
  const path = `${userId}/avatar.jpg`;
  const { error: uploadError } = await supabase.storage
    .from("profile-photos")
    .upload(path, photo, { upsert: true, contentType: "image/jpeg", cacheControl: "3600" });
  if (uploadError) throw uploadError;
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_path: path })
    .eq("user_id", userId);
  if (updateError) throw updateError;
  const { data: signedPhoto, error: signedPhotoError } = await supabase.storage
    .from("profile-photos")
    .createSignedUrl(path, 60 * 60 * 24);
  if (signedPhotoError) throw signedPhotoError;
  return signedPhoto.signedUrl;
}

function PageHeading({ title, description }: { title: string; description: string }) {
  return (
    <header className="mb-6 space-y-1">
      <p className="text-xs font-semibold text-primary">پورتال سازمانی</p>
      <h1 className="font-display text-2xl font-extrabold">{title}</h1>
      <p className="text-sm text-muted-foreground">{description}</p>
    </header>
  );
}

function Notice({ message, error = false }: { message: string; error?: boolean }) {
  return (
    <p
      role={error ? "alert" : "status"}
      className={`rounded-lg border p-3 text-sm leading-6 ${
        error
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-border bg-secondary/50 text-muted-foreground"
      }`}
    >
      {message}
    </p>
  );
}

export function DashboardModule({
  onNavigate,
  role,
}: {
  onNavigate: (module: "calculator" | "projects") => void;
  role: AppRole;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [duePayments, setDuePayments] = useState<
    { id: string; title: string; amount: number; due_date: string | null }[]
  >([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void supabase
      .from("projects")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(100)
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) {
          console.error("Unable to load dashboard project metrics.", queryError);
          setError("گزارش پروژه‌ها بارگیری نشد.");
        } else {
          setProjects(data ?? []);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (role !== "admin") return;
    const today = new Date();
    const through = new Date(today);
    through.setDate(through.getDate() + 14);
    void supabase
      .from("payment_milestones")
      .select("id,title,amount,due_date")
      .eq("status", "pending")
      .not("due_date", "is", null)
      .lte("due_date", through.toISOString().slice(0, 10))
      .order("due_date", { ascending: true })
      .limit(20)
      .then(({ data, error: paymentError }) => {
        if (paymentError) {
          console.error("Unable to load payment due alerts.", paymentError);
          setError((current) => current || "هشدار سررسید چک‌ها بارگیری نشد.");
        } else {
          setDuePayments(data ?? []);
        }
      });
  }, [role]);

  const activeCount = projects.filter(
    (project) => !["delivered", "cancelled"].includes(project.status),
  ).length;
  const metrics = [
    { label: "کل پروژه‌ها", value: projects.length, icon: FolderKanban },
    { label: "پروژه‌های فعال", value: activeCount, icon: Activity },
    {
      label: "در انتظار برآورد",
      value: projects.filter((project) => project.status === "quoting").length,
      icon: RefreshCw,
    },
  ];

  return (
    <div>
      <PageHeading
        title="داشبورد و گزارش‌ها"
        description="نمای کلی پروژه‌ها و دسترسی سریع به کارهای روزانه."
      />
      {error && <Notice message={error} error />}
      {role === "admin" && duePayments.length > 0 && (
        <section className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <h2 className="font-bold text-amber-900">سررسید پرداخت و چک در ۱۴ روز آینده یا معوق</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {duePayments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap justify-between gap-2">
                <span>{payment.title}</span>
                <span className="font-semibold">
                  {fa(payment.amount)} ریال · {payment.due_date ? faDate(payment.due_date) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(({ label, value, icon: Icon }) => (
          <article key={label} className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{label}</p>
              <Icon className="size-5 text-primary" />
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold">{loading ? "—" : fa(value)}</p>
          </article>
        ))}
      </div>
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">پروژه‌های اخیر</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              آخرین پروژه‌هایی که ایجاد یا به‌روزرسانی شده‌اند.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={() => onNavigate("projects")}>
            مشاهدهٔ همه
          </Button>
        </div>
        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">در حال بارگیری…</p>
        ) : projects.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            هنوز پروژه‌ای ثبت نشده است.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {projects.slice(0, 5).map((project) => (
              <div
                key={project.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold">{project.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{project.customer_name}</p>
                </div>
                <span className="rounded-full bg-secondary px-3 py-1 text-xs">
                  {projectStatuses.find(([value]) => value === project.status)?.[1] ??
                    project.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button type="button" onClick={() => onNavigate("calculator")}>
          شروع مترهٔ جدید
        </Button>
        <Button type="button" variant="outline" onClick={() => onNavigate("projects")}>
          مدیریت پروژه‌ها
        </Button>
      </div>
    </div>
  );
}

let projectsCache: { key: string; data: Project[]; time: number } | null = null;
const PROJECTS_CACHE_TTL = 30_000;

export function ProjectsModule({ role }: { role: AppRole }) {
  const cacheKey = role;
  const initialCached =
    projectsCache && projectsCache.key === cacheKey && Date.now() - projectsCache.time < PROJECTS_CACHE_TTL
      ? projectsCache.data
      : null;
  const [projects, setProjects] = useState<Project[]>(initialCached ?? []);
  const [loading, setLoading] = useState(!initialCached);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const canEdit = role === "admin" || role === "sales";
  /* حذف پروژه فقط برای مدیر سامانه مجاز است (اتکا به سیاست projects_admin_delete در دیتابیس) */
  const canDelete = role === "admin";
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    customer_name: "",
    phone: "",
    location: "",
    crop: "",
    area_sqm: "",
    notes: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("projects")
      .select("*")
      .order("updated_at", { ascending: false });
    if (queryError) {
      console.error("Unable to load CRM projects.", queryError);
      setError("پروژه‌ها بارگیری نشدند.");
    } else {
      const rows = data ?? [];
      setProjects(rows);
      projectsCache = { key: role, data: rows, time: Date.now() };
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const cached =
      projectsCache !== null &&
      projectsCache.key === cacheKey &&
      Date.now() - projectsCache.time < PROJECTS_CACHE_TTL;
    if (cached) return;
    void load();
  }, [load, cacheKey]);

  async function addProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) return;
    setBusy(true);
    setError("");
    setMessage("");
    const area = form.area_sqm.trim() ? Number(form.area_sqm) : null;
    if (area !== null && (!Number.isFinite(area) || area < 0)) {
      setError("مساحت پروژه باید عددی نامنفی باشد.");
      setBusy(false);
      return;
    }
    const { error: insertError } = await supabase.from("projects").insert({
      name: form.name.trim(),
      customer_name: form.customer_name.trim(),
      phone: form.phone.trim(),
      location: form.location.trim(),
      crop: form.crop.trim(),
      area_sqm: area,
      notes: form.notes.trim(),
    });
    if (insertError) {
      console.error("Unable to create a CRM project.", insertError);
      setError("ثبت پروژه انجام نشد؛ دسترسی و اتصال پایگاه‌داده را بررسی کنید.");
    } else {
      setForm({
        name: "",
        customer_name: "",
        phone: "",
        location: "",
        crop: "",
        area_sqm: "",
        notes: "",
      });
      setMessage("پروژه ثبت شد.");
      await load();
    }
    setBusy(false);
  }

  async function deleteProject(project: Project) {
    if (!canDelete) return;
    setDeletingId(project.id);
    setError("");
    setMessage("");
    const { error: deleteError } = await supabase.from("projects").delete().eq("id", project.id);
    setDeletingId(null);
    if (deleteError) {
      console.error("Unable to delete a CRM project.", deleteError);
      const blocked = (deleteError as { code?: string }).code === "23503";
      setError(
        blocked
          ? "این پروژه سند مالی یا قرارداد مرتبط دارد؛ برای حذف ابتدا اسناد مالی آن را منتقل یا حذف کنید."
          : "حذف پروژه انجام نشد؛ دسترسی مدیر و اتصال پایگاه‌داده را بررسی کنید.",
      );
      setConfirmDelete(null);
      return;
    }
    setMessage(`پروژهٔ «${project.name}» حذف شد.`);
    setConfirmDelete(null);
    await load();
  }

  async function changeStatus(projectId: string, status: string) {
    if (!canEdit) return;
    setError("");
    const { error: updateError } = await supabase
      .from("projects")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", projectId);
    if (updateError) {
      console.error("Unable to update a CRM project status.", updateError);
      setError("تغییر وضعیت پروژه ذخیره نشد.");
    } else {
      await load();
    }
  }

  return (
    <div>
      <PageHeading
        title="پروژه‌ها و کارفرمایان"
        description="ثبت، پیگیری و مشاهدهٔ وضعیت پروژه‌های گلخانه‌سازی."
      />
      {error && <Notice message={error} error />}
      {message && <Notice message={message} />}
      {canEdit && (
        <form
          onSubmit={addProject}
          className="mb-6 rounded-xl border border-border bg-card p-4 sm:p-5"
        >
          <h2 className="mb-4 flex items-center gap-2 font-display font-bold">
            <Plus className="size-4 text-primary" />
            ثبت پروژه
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ["name", "نام پروژه", true],
                ["customer_name", "نام کارفرما", true],
                ["phone", "تلفن", false],
                ["location", "موقعیت پروژه", false],
                ["crop", "نوع محصول", false],
                ["area_sqm", "مساحت (متر مربع)", false],
              ] as const
            ).map(([key, label, required]) => (
              <label key={key} className="space-y-1.5 text-sm font-medium">
                {label}
                <Input
                  type={key === "area_sqm" ? "number" : "text"}
                  min={key === "area_sqm" ? 0 : undefined}
                  step={key === "area_sqm" ? "any" : undefined}
                  required={required}
                  value={form[key]}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, [key]: event.target.value }))
                  }
                />
              </label>
            ))}
            <label className="space-y-1.5 text-sm font-medium sm:col-span-2 lg:col-span-3">
              یادداشت
              <Input
                value={form.notes}
                onChange={(event) =>
                  setForm((previous) => ({ ...previous, notes: event.target.value }))
                }
              />
            </label>
          </div>
          <Button type="submit" className="mt-4" disabled={busy}>
            {busy ? "در حال ثبت…" : "ذخیرهٔ پروژه"}
          </Button>
        </form>
      )}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border p-4">
          <h2 className="font-display font-bold">فهرست پروژه‌ها</h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className="size-4" />
            بروزرسانی
          </Button>
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm text-muted-foreground">در حال بارگیری پروژه‌ها…</p>
        ) : projects.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">پروژه‌ای ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right text-sm">
              <thead className="bg-secondary/60 text-xs text-muted-foreground">
                <tr>
                  {["پروژه", "کارفرما", "محصول", "مساحت", "وضعیت", "آخرین تغییر"].map((item) => (
                    <th key={item} className="px-4 py-3 font-semibold">
                      {item}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {projects.map((project) => (
                  <tr key={project.id}>
                    <td className="px-4 py-3 font-semibold">
                      {project.name}
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">
                        {project.location || "موقعیت ثبت نشده"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {project.customer_name}
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {project.phone}
                      </span>
                    </td>
                    <td className="px-4 py-3">{project.crop || "—"}</td>
                    <td className="px-4 py-3">
                      {project.area_sqm === null ? "—" : `${fa(project.area_sqm)} م²`}
                    </td>
                    <td className="px-4 py-3">
                      {canEdit ? (
                        <select
                          aria-label={`وضعیت ${project.name}`}
                          value={project.status}
                          onChange={(event) => void changeStatus(project.id, event.target.value)}
                          className="h-9 rounded-md border border-input bg-background px-2"
                        >
                          {projectStatuses.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        (projectStatuses.find(([value]) => value === project.status)?.[1] ??
                        project.status)
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {faDate(project.updated_at)}
                      {canDelete &&
                        (confirmDelete === project.id ? (
                          <span className="mt-1 flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              className="h-7 px-2 text-[11px]"
                              disabled={deletingId === project.id}
                              onClick={() => void deleteProject(project)}
                            >
                              {deletingId === project.id ? "در حال حذف…" : "تأیید حذف"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-[11px]"
                              onClick={() => setConfirmDelete(null)}
                            >
                              لغو
                            </Button>
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="mt-1 h-7 gap-1 px-2 text-[11px] text-destructive hover:bg-destructive/10"
                            aria-label={`حذف پروژهٔ ${project.name}`}
                            onClick={() => setConfirmDelete(project.id)}
                          >
                            <Trash2 className="size-3.5" />
                            حذف
                          </Button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

type ActivityRow = {
  id: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: unknown;
  created_at: string;
};

export function ActivityModule() {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void supabase
      .from("activity_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) {
          console.error("Unable to load the portal activity log.", queryError);
          setError("گزارش فعالیت بارگیری نشد.");
        } else {
          setRows(data ?? []);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <PageHeading
        title="رصد فعالیت و ممیزی"
        description="ثبت تغییر وضعیت پروژه‌ها، دعوت کاربر و تغییر نقش با زمان و عامل رویداد."
      />
      {error && <Notice message={error} error />}
      {loading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">در حال بارگیری رویدادها…</p>
      ) : rows.length === 0 ? (
        <Notice message="هنوز رویدادی در گزارش ممیزی ثبت نشده است." />
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right text-sm">
              <thead className="bg-secondary/60 text-xs text-muted-foreground">
                <tr>
                  {["زمان", "کاربر", "عملیات", "موضوع", "جزئیات"].map((item) => (
                    <th key={item} className="px-4 py-3">
                      {item}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={row['id']}>
                    <td className="whitespace-nowrap px-4 py-3 text-xs">
                      {faDate(row['created_at'])}
                    </td>
                    <td className="px-4 py-3">{row['actor_email'] || "سامانه"}</td>
                    <td className="px-4 py-3">{row['action']}</td>
                    <td className="px-4 py-3">
                      {row['entity_type']} ·{" "}
                      <span className="text-xs text-muted-foreground">{row['entity_id']}</span>
                    </td>
                    <td className="max-w-72 px-4 py-3 text-xs text-muted-foreground" dir="auto">
                      {JSON.stringify(row['details'])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

const adminUserSchema = z.object({
  user_id: z.string().uuid(),
  email: z.string(),
  username: z.string(),
  display_name: z.string(),
  created_at: z.string(),
  status: z.enum(["active", "suspended"]),
  avatar_path: z.string().nullable(),
  role: z.enum(appRoles).nullable(),
  requested_role: z.enum(appRoles).nullable().optional(),
  permissions: z.record(z.enum(portalModules), z.boolean()),
});
const passwordResetRequestSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  identifier: z.string().optional(),
  email: z.string(),
  username: z.string().optional(),
  display_name: z.string(),
  requested_at: z.string(),
  request_count: z.number().optional(),
});
const usersResponseSchema = z.object({
  users: z.array(adminUserSchema),
  passwordResetRequests: z.array(passwordResetRequestSchema).optional(),
});
type ManagedUser = z.infer<typeof adminUserSchema>;
type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;

export function UsersModule({
  auth,
  initialTab = "staff",
}: {
  auth: PortalAuth;
  initialTab?: "staff" | "audit";
}) {
  const [activeUserTab, setActiveUserTab] = useState(initialTab);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [resetRequests, setResetRequests] = useState<PasswordResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<AppRole | "all">("all");
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editRole, setEditRole] = useState<AppRole>("sales");
  const [editPermissions, setEditPermissions] = useState<ModulePermissions>(
    defaultModulePermissions("sales"),
  );
  const [approvalRoles, setApprovalRoles] = useState<Record<string, AppRole>>({});
  const [savingUser, setSavingUser] = useState(false);
  const canManageUsers = canAccessModuleForUser(auth.role, "users", auth.permissions);

  useEffect(() => {
    setActiveUserTab(initialTab);
  }, [initialTab]);

  const apiRequest = useCallback(async (method: "GET" | "PATCH" | "DELETE", body?: unknown) => {
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const token = data.session?.access_token;
    if (!token) throw new Error("نشست ورود منقضی شده است؛ دوباره وارد شوید.");
    const response = await fetch("/api/admin/users", {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const payload: unknown = await response.json();
    if (!response.ok) {
      const errorMessage =
        typeof payload === "object" &&
        payload !== null &&
        "error" in payload &&
        typeof payload.error === "string"
          ? payload.error
          : "درخواست مدیریت کاربر انجام نشد.";
      throw new Error(errorMessage);
    }
    return payload;
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await apiRequest("GET");
      const parsed = usersResponseSchema.safeParse(payload);
      if (!parsed.success) throw new Error("پاسخ فهرست کاربران معتبر نیست.");
      setUsers(parsed.data.users);
      setResetRequests(parsed.data.passwordResetRequests ?? []);
    } catch (cause) {
      console.error("Unable to load portal users.", cause);
      setError(cause instanceof Error ? cause.message : "کاربران بارگیری نشدند.");
    } finally {
      setLoading(false);
    }
  }, [apiRequest]);

  // فهرست کاربران فقط وقتی تب «کاربران و پرسنل» باز است خوانده می‌شود؛ ورود به تب
  // ممیزی نباید یک درخواست مدیریت کاربران بی‌مصرف بفرستد.
  const staffTabVisible = canManageUsers && activeUserTab === "staff";
  useEffect(() => {
    if (!staffTabVisible) {
      setLoading(false);
      return;
    }
    void loadUsers();
  }, [staffTabVisible, loadUsers]);

  const approvedUsers = users.filter((user) => user.role !== null);
  const pendingUsers = users.filter((user) => user.role === null);
  const searchableUsers = approvedUsers.filter((user) => {
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch =
      !query ||
      [user.display_name, user.username, user.email].some((value) =>
        value.toLocaleLowerCase().includes(query),
      );
    return matchesSearch && (roleFilter === "all" || user.role === roleFilter);
  });
  const countByLabel = (pattern: RegExp) =>
    approvedUsers.filter((user) => user.role !== null && pattern.test(roleLabels[user.role])).length;
  const kpis = [
    { title: "کل پرسنل تأییدشده", count: approvedUsers.length, icon: Users },
    {
      title: "کارشناسان فروش",
      count: countByLabel(/فروش/),
      icon: Activity,
    },
    {
      title: "تیم فنی",
      count: countByLabel(/فنی|مهندس/),
      icon: FolderKanban,
    },
    {
      title: "کارخانه و کارگاه",
      count: countByLabel(/کارخانه|کارگاه/),
      icon: RefreshCw,
    },
  ];

  function startEditing(user: ManagedUser) {
    setEditingUser(user);
    setEditDisplayName(user.display_name);
    setEditRole(user.role ?? "sales");
    setEditPermissions(normalizeModulePermissions(user.role, user.permissions));
    setError("");
    setMessage("");
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    setError("");
    setMessage("");
    try {
      await apiRequest("PATCH", {
        userId: editingUser.user_id,
        displayName: editDisplayName,
        role: editRole,
        permissions: editPermissions,
        action: editingUser.role === null ? "approve" : undefined,
      });
      setEditingUser(null);
      setMessage("مشخصات و نقش پرسنل ذخیره شد.");
      await loadUsers();
    } catch (cause) {
      console.error("Unable to update a portal user.", cause);
      setError(cause instanceof Error ? cause.message : "ذخیرهٔ تغییرات انجام نشد.");
    } finally {
      setSavingUser(false);
    }
  }

  async function approveUser(user: ManagedUser) {
    setError("");
    setMessage("");
    try {
      await apiRequest("PATCH", {
        userId: user.user_id,
        role: approvalRoles[user.user_id] ?? user.requested_role ?? "sales",
        action: "approve",
      });
      setMessage(`درخواست ${user.display_name} تأیید شد.`);
      await loadUsers();
    } catch (cause) {
      console.error("Unable to approve a portal user.", cause);
      setError(cause instanceof Error ? cause.message : "تأیید درخواست انجام نشد.");
    }
  }

  async function rejectUser(user: ManagedUser) {
    setError("");
    setMessage("");
    try {
      await apiRequest("DELETE", { userId: user.user_id });
      setMessage(`درخواست ${user.display_name} رد و حساب حذف شد.`);
      await loadUsers();
    } catch (cause) {
      console.error("Unable to reject a portal user.", cause);
      setError(cause instanceof Error ? cause.message : "رد درخواست انجام نشد.");
    }
  }

  async function changeUserStatus(user: ManagedUser) {
    const action = user.status === "active" ? "suspend" : "activate";
    const question =
      action === "suspend"
        ? `دسترسی ${user.display_name} تعلیق شود؟`
        : `دسترسی ${user.display_name} دوباره فعال شود؟`;
    if (!window.confirm(question)) return;
    setError("");
    setMessage("");
    try {
      await apiRequest("PATCH", { userId: user.user_id, action });
      setMessage(action === "suspend" ? "دسترسی کاربر تعلیق شد." : "دسترسی کاربر فعال شد.");
      await loadUsers();
    } catch (cause) {
      console.error("Unable to change a portal user's account status.", cause);
      setError(cause instanceof Error ? cause.message : "تغییر وضعیت حساب انجام نشد.");
    }
  }

  async function deleteUser(user: ManagedUser) {
    if (!window.confirm(`حساب ${user.display_name} به‌طور کامل حذف شود؟ این کار بازگشت‌پذیر نیست.`)) {
      return;
    }
    setError("");
    setMessage("");
    try {
      await apiRequest("DELETE", { userId: user.user_id });
      setMessage("حساب کاربر حذف شد.");
      await loadUsers();
    } catch (cause) {
      console.error("Unable to delete a portal user.", cause);
      setError(cause instanceof Error ? cause.message : "حذف حساب انجام نشد.");
    }
  }

  async function sendPasswordRecovery(user: { user_id: string; email: string }) {
    setError("");
    setMessage("");
    try {
      const reset = (await apiRequest("PATCH", {
        userId: user.user_id,
        action: "reset_password",
      })) as { temporaryPassword?: string } | null;
      setMessage(
        reset?.temporaryPassword
          ? `رمز عبور موقت ${user.email} ساخته شد: ${reset.temporaryPassword} — این رمز را به کاربر بدهید و از او بخواهید آن را تغییر دهد.`
          : `رمز عبور ${user.email} بازنشانی شد.`,
      );
      await loadUsers();
    } catch (cause) {
      console.error("Unable to send a portal password recovery link.", cause);
      setError(cause instanceof Error ? cause.message : "ارسال پیوند بازیابی انجام نشد.");
    }
  }

  return (
    <Tabs
      value={canManageUsers ? activeUserTab : "audit"}
      onValueChange={(value) => {
        if (value === "staff" || value === "audit") setActiveUserTab(value);
      }}
      dir="rtl"
      className="space-y-4"
    >
      <TabsList className="h-auto flex-wrap justify-start">
        {canManageUsers && <TabsTrigger value="staff">کاربران و پرسنل</TabsTrigger>}
        {canAccessModuleForUser(auth.role, "activity", auth.permissions) && (
          <TabsTrigger value="audit">ممیزی و لاگ‌ها</TabsTrigger>
        )}
      </TabsList>
      {canManageUsers && (
      <TabsContent value="staff">
        <div>
      <PageHeading
        title="مدیریت کاربران و پرسنل"
        description="درخواست‌های عضویت را بررسی کنید و اطلاعات و دسترسی سازمانی پرسنل را مدیریت کنید."
      />
      {error && <Notice message={error} error />}
      {message && <Notice message={message} />}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ title, count, icon: Icon }) => (
          <article key={title} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{title}</p>
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-2xl font-extrabold">{loading ? "—" : fa(count)}</p>
          </article>
        ))}
      </div>
      <section className="mb-6 overflow-hidden rounded-xl border border-amber-500/30 bg-amber-500/[0.04]">
        <div className="flex items-center justify-between gap-3 border-b border-amber-500/20 p-4">
          <div>
            <h2 className="font-display font-bold">درخواست‌های جدید در انتظار تأیید</h2>
            <p className="mt-1 text-sm text-muted-foreground">برای هر درخواست، واحد سازمانی مناسب را تعیین کنید.</p>
          </div>
          <span className="rounded-full bg-amber-500/10 px-3 py-1 text-sm font-bold text-amber-800">
            {fa(pendingUsers.length)}
          </span>
        </div>
        {loading ? (
          <p className="p-6 text-center text-sm text-muted-foreground">در حال بارگیری درخواست‌ها…</p>
        ) : pendingUsers.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">درخواست جدیدی در انتظار بررسی نیست.</p>
        ) : (
          <div className="divide-y divide-amber-500/15">
            {pendingUsers.map((user) => (
              <div key={user.user_id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{user.display_name}</p>
                  <p className="mt-1 text-xs text-muted-foreground" dir="ltr">{user.username} · {user.email}</p>
                </div>
                <select
                  aria-label={`نقش درخواستی ${user.display_name}`}
                  className="h-9 min-w-36 rounded-md border border-input bg-background px-2 text-sm"
                  value={approvalRoles[user.user_id] ?? user.requested_role ?? "sales"}
                  onChange={(event) =>
                    setApprovalRoles((current) => ({
                      ...current,
                      [user.user_id]: event.target.value as AppRole,
                    }))
                  }
                >
                  {appRoles.filter((role) => role !== "admin").map((role) => (
                    <option key={role} value={role}>{roleLabels[role]}</option>
                  ))}
                </select>
                <p className="w-full text-xs text-muted-foreground">
                  واحد درخواستی: {user.requested_role ? roleLabels[user.requested_role] : "بدون تعیین"}
                </p>
                <Button type="button" size="sm" onClick={() => void approveUser(user)}>
                  <UserCheck className="ml-1 size-4" />
                  تأیید و تعیین نقش
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => void rejectUser(user)}
                >
                  <UserX className="ml-1 size-4" />
                  رد درخواست
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
      {resetRequests.length > 0 && (
        <section className="mb-6 overflow-hidden rounded-xl border border-primary/30 bg-primary/[0.04]">
          <div className="flex items-center justify-between gap-3 border-b border-primary/20 p-4">
            <div>
              <h2 className="font-display font-bold">درخواست‌های بازیابی رمز عبور</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                این پرسنل رمز خود را فراموش کرده‌اند و از صفحهٔ ورود درخواست داده‌اند؛ یک رمز موقت بسازید و به خودشان اطلاع دهید.
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
              {fa(resetRequests.length)}
            </span>
          </div>
          <div className="divide-y divide-primary/10">
            {resetRequests.map((request) => (
              <div key={request.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{request.display_name || request.username || request.email}</p>
                  <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                    {request.username ? `${request.username} · ` : ""}
                    {request.email}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  درخواست:{" "}
                  {request.requested_at
                    ? new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "short" }).format(
                        new Date(request.requested_at),
                      )
                    : "—"}
                  {(request.request_count ?? 1) > 1 ? ` · ${fa(request.request_count ?? 1)} بار` : ""}
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => void sendPasswordRecovery({ user_id: request.user_id, email: request.email })}
                >
                  <KeyRound className="size-4" />
                  ساخت رمز موقت
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div>
            <h2 className="font-display font-bold">پرسنل تأییدشده</h2>
            <p className="mt-1 text-xs text-muted-foreground">جست‌وجو و مدیریت دسترسی اعضای سازمان</p>
          </div>
          <span className="text-xs text-muted-foreground">{fa(searchableUsers.length)} نفر</span>
        </div>
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[minmax(220px,1fr)_220px]">
          <label className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="جست‌وجو در نام، نام کاربری یا ایمیل…"
              aria-label="جست‌وجوی پرسنل"
              className="pr-9"
            />
          </label>
          <select
            aria-label="فیلتر نقش سازمانی"
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            value={roleFilter}
            onChange={(event) =>
              setRoleFilter(event.target.value === "all" ? "all" : (event.target.value as AppRole))
            }
          >
            <option value="all">همهٔ نقش‌ها</option>
            {appRoles.map((role) => (
              <option key={role} value={role}>{roleLabels[role]}</option>
            ))}
          </select>
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm text-muted-foreground">در حال بارگیری کاربران…</p>
        ) : searchableUsers.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            پرسنلی با این مشخصات پیدا نشد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-right text-sm">
              <thead className="bg-secondary/60 text-xs text-muted-foreground">
                <tr>
                  {["نام", "نام کاربری", "ایمیل", "نقش سازمانی", "وضعیت", "تاریخ عضویت", "عملیات"].map((label) => (
                    <th key={label} className="px-4 py-3">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {searchableUsers.map((user) => (
                  <tr key={user.user_id}>
                    <td className="px-4 py-3 font-semibold">
                      {user.display_name || "—"}
                    </td>
                    <td className="px-4 py-3">{user.username}</td>
                    <td className="px-4 py-3" dir="ltr">
                      {user.email}
                    </td>
                    <td className="px-4 py-3">{user.role ? roleLabels[user.role] : "—"}</td>
                    <td className="px-4 py-3">
                      {user.status === "suspended" ? "تعلیق‌شده" : "فعال"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {faDate(user.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => startEditing(user)}>
                          <Pencil className="ml-1 size-3.5" />
                          ویرایش کاربر
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void sendPasswordRecovery(user)}
                        >
                          <KeyRound className="ml-1 size-3.5" />
                          ارسال لینک رمز
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={user.user_id === auth.userId}
                          onClick={() => void changeUserStatus(user)}
                        >
                          {user.status === "active" ? "تعلیق" : "فعال‌سازی"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:text-destructive"
                          disabled={user.user_id === auth.userId}
                          onClick={() => void deleteUser(user)}
                        >
                          <Trash2 className="ml-1 size-3.5" />
                          حذف کامل
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {editingUser && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-4 sm:items-start sm:py-16"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingUser) setEditingUser(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-user-title"
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl max-h-[85dvh] overflow-y-auto"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 id="edit-user-title" className="font-display text-lg font-bold">ویرایش کاربر</h2>
                <p className="mt-1 text-xs text-muted-foreground">{editingUser.email}</p>
              </div>
              <button
                type="button"
                aria-label="بستن پنجره"
                className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"
                disabled={savingUser}
                onClick={() => setEditingUser(null)}
              >
                <X className="size-4" />
              </button>
            </div>
            <form className="space-y-4" onSubmit={(event) => void saveUser(event)}>
              <label className="block space-y-2 text-sm font-medium">
                نام و نام خانوادگی
                <Input
                  required
                  maxLength={100}
                  value={editDisplayName}
                  onChange={(event) => setEditDisplayName(event.target.value)}
                />
              </label>
              <label className="block space-y-2 text-sm font-medium">
                نقش سازمانی
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3"
                  value={editRole}
                  disabled={editingUser.user_id === auth.userId}
                  onChange={(event) => {
                    const nextRole = event.target.value as AppRole;
                    setEditRole(nextRole);
                    setEditPermissions(defaultModulePermissions(nextRole));
                  }}
                >
                  {appRoles.map((role) => (
                    <option key={role} value={role}>{roleLabels[role]}</option>
                  ))}
                </select>
                {editingUser.user_id === auth.userId && (
                  <span className="block text-xs text-muted-foreground">نقش مدیر ارشد قابل تغییر نیست.</span>
                )}
              </label>
              <fieldset className="space-y-2 rounded-lg border p-3">
                <legend className="px-1 text-sm font-semibold">دسترسی به بخش‌های سامانه</legend>
                <p className="text-xs leading-5 text-muted-foreground">
                  هر بخش را می‌توانید مستقل از نقش سازمانی فعال یا غیرفعال کنید؛ نقش سازمانی فقط دسترسی‌های پیش‌فرض را تعیین می‌کند.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {portalModules.map((module) => {
                    return (
                      <label key={module} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={editPermissions[module]}
                          disabled={
                            editRole === "admin" ||
                            editingUser.user_id === auth.userId
                          }
                          onChange={(event) =>
                            setEditPermissions((current) => ({
                              ...current,
                              [module]: event.target.checked,
                            }))
                          }
                          className="size-4 accent-primary"
                        />
                        {moduleLabels[module]}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" disabled={savingUser} onClick={() => setEditingUser(null)}>
                  انصراف
                </Button>
                <Button type="submit" disabled={savingUser}>
                  {savingUser ? "در حال ذخیره…" : "ذخیره تغییرات"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
        </div>
      </TabsContent>
      )}
      {canAccessModuleForUser(auth.role, "activity", auth.permissions) && (
        <TabsContent value="audit">
          <ActivityModule />
        </TabsContent>
      )}
    </Tabs>
  );
}

export function ModuleLoading() {
  return <p className="py-10 text-center text-sm text-muted-foreground">در حال بارگیری بخش…</p>;
}
