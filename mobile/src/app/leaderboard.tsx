import { router, Stack, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { MascotLoader } from "@/components/MascotLoader";
import { ExpIcon } from "@/components/Points";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { DISPLAY, Text } from "@/components/Text";
import { Button, Card, EmptyState, ErrorText, styles } from "@/components/ui";
import { api, type Leaderboard, type LeaderboardEntry, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { C, R, STICKER } from "@/lib/theme";

/** Ít người hơn thì "xếp hạng" không có nghĩa — cùng ngưỡng với web */
const MIN_PLAYERS = 10;
/** Bục: hạng 1 đứng giữa và cao nhất */
const STEP_H = [104, 72, 52];
const PODIUM_ORDER = [1, 0, 2];

const useFmt = () => {
  const { lang } = useI18n();
  return (n: number) => n.toLocaleString(lang === "de" ? "de-DE" : "vi-VN");
};

/** Người khác: server chỉ gửi từ đầu của tên → thêm *** mờ. Mình: tên đầy đủ */
function RankName({ name, mine, size = 15 }: { name: string; mine: boolean; size?: number }) {
  return (
    <Text numberOfLines={1} style={{ flexShrink: 1, color: C.text, fontSize: size, fontWeight: "700" }}>
      {name}
      {!mine && <Text style={{ color: C.muted, fontWeight: "400" }}> ***</Text>}
    </Text>
  );
}

function Exp({ total }: { total: number }) {
  const fmt = useFmt();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <ExpIcon size={16} />
      <Text style={{ color: C.gem, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{fmt(total)}</Text>
    </View>
  );
}

function YouBadge() {
  const { t } = useI18n();
  return (
    <View style={{ backgroundColor: C.accentSoft, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
      <Text style={{ color: C.accentText, fontSize: 12, fontWeight: "700" }}>{t("rank.you")}</Text>
    </View>
  );
}

const face = (r: LeaderboardEntry, user: User) => ({ name: r.name, avatarUrl: r.id === user.id ? user.avatarUrl : null });

function Podium({ top, user }: { top: LeaderboardEntry[]; user: User }) {
  const { t } = useI18n();
  const fmt = useFmt();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 20 }}>
      {PODIUM_ORDER.filter((i) => top[i]).map((i) => {
        const r = top[i];
        const mine = r.id === user.id;
        const first = i === 0;
        return (
          <View
            key={r.id}
            accessible
            accessibilityLabel={`${t("rank.place", { rank: r.rank })}: ${r.name}, ${fmt(r.total)} Exp${mine ? `, ${t("rank.you")}` : ""}`}
            style={{ flex: 1, alignItems: "center", gap: 4 }}
          >
            {first && <SymbolView name="crown.fill" size={24} tintColor={C.gold} />}
            <ProfileAvatar user={face(r, user)} size={first ? 64 : 48} />
            <RankName name={r.name} mine={mine} />
            <Exp total={r.total} />
            {mine && <YouBadge />}
            <View
              style={{
                width: "100%",
                height: STEP_H[i],
                marginTop: 6,
                paddingTop: 6,
                alignItems: "center",
                borderTopLeftRadius: 12,
                borderTopRightRadius: 12,
                backgroundColor: first ? C.buttonBg : C.card2,
              }}
            >
              <Text style={{ color: first ? C.onAccent : C.text, fontFamily: DISPLAY, fontSize: first ? 34 : 24, fontWeight: "800" }}>{r.rank}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Hạng của mình + còn bao nhiêu Exp nữa thì vượt người ngay trên (đang ngoài top → người cuối bảng) */
function MyRank({ board: { top, me, players }, user }: { board: Leaderboard; user: User }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const open = players >= MIN_PLAYERS;
  const ahead = open && me.rank !== null ? top.filter((r) => r.total > me.total).at(-1) : undefined;
  const title = !open ? t("rank.total") : me.rank === null ? t("rank.none") : `#${fmt(me.rank)}`;
  const sub = !open ? t("rank.soon", { min: MIN_PLAYERS }) : me.rank === null ? t("rank.noneHint") : t("rank.among", { players: fmt(players) });
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <ProfileAvatar user={user} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: open && me.rank !== null ? 28 : 18, fontWeight: "800" }}>{title}</Text>
          <Text style={{ color: C.muted, fontSize: 13, lineHeight: 18 }}>{sub}</Text>
        </View>
        <Exp total={me.total} />
      </View>
      {ahead && <Text style={{ color: C.text, fontSize: 14, fontWeight: "600", lineHeight: 20 }}>{t("rank.ahead", { exp: fmt(ahead.total - me.total + 1), name: ahead.name })}</Text>}
    </Card>
  );
}

/** Bảng xếp hạng theo tổng Exp (mở từ Tiện ích) — cùng dữ liệu với hallovn.de/leaderboard */
export default function LeaderboardScreen() {
  const { t } = useI18n();
  const { user, ready } = useAuth();
  const me = user?.id ?? null;
  const [loaded, setLoaded] = useState<{ user: number; board: Leaderboard } | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const board = loaded && loaded.user === me ? loaded.board : null;

  const load = useCallback(async () => {
    if (me === null) return;
    try {
      const r = await api<Leaderboard>("/leaderboard");
      setLoaded({ user: me, board: r });
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [me]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("rank.title") }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 16, paddingBottom: 60, gap: 16 }}
        refreshControl={
          user ? (
            <RefreshControl
              refreshing={refreshing}
              tintColor={C.accentText}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          ) : undefined
        }
      >
        {ready && !user && (
          <EmptyState icon="trophy" title={t("rank.title")} body={t("rank.login")} action={<Button title={t("loginOrRegister")} variant="primary" onPress={() => router.push("/login")} />} />
        )}
        {user && (
          <>
            <ErrorText>{error}</ErrorText>
            {!board && !error && <MascotLoader />}
            {!board && !!error && <Button title={t("retry")} onPress={() => void load()} />}
            {board && <MyRank board={board} user={user} />}
            {board && board.players >= MIN_PLAYERS && (
              <View style={{ backgroundColor: C.card, ...STICKER, borderRadius: R.lg, overflow: "hidden" }}>
                <Podium top={board.top} user={user} />
                {board.top.slice(3).map((r) => {
                  const mine = r.id === user.id;
                  return (
                    <View
                      key={r.id}
                      accessible
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        minHeight: 56,
                        paddingHorizontal: 16,
                        paddingVertical: 8,
                        borderTopWidth: 1,
                        borderTopColor: C.line,
                        backgroundColor: mine ? C.accentSoft : "transparent",
                      }}
                    >
                      <Text style={{ width: 26, color: C.muted, fontSize: 15, fontWeight: "700", textAlign: "center", fontVariant: ["tabular-nums"] }}>{r.rank}</Text>
                      <ProfileAvatar user={face(r, user)} size={36} />
                      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <RankName name={r.name} mine={mine} />
                        {mine && <YouBadge />}
                      </View>
                      <Exp total={r.total} />
                    </View>
                  );
                })}
              </View>
            )}
            {board && <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19, marginHorizontal: 4 }}>{t("rank.rules")}</Text>}
          </>
        )}
      </ScrollView>
    </View>
  );
}
