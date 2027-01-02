import { useState } from "react";
import { SymbolView } from "expo-symbols";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { ActionSheetIOS, ActivityIndicator, Alert, Platform, Pressable, View } from "react-native";
import { Text } from "@/components/Text";
import { api, avatarSource, fileForm, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { confirmDestructive, showError } from "@/lib/dialogs";
import { useI18n } from "@/lib/i18n";
import { C } from "@/lib/theme";

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => Array.from(w)[0]?.toUpperCase() ?? "") // theo code point: tên bắt đầu bằng emoji không bị cắt đôi thành "�"
    .join("") || "?";

const AVATAR_SIZE = 400; // cạnh ảnh đại diện gửi lên server (px) — đủ nét cho màn Retina, chỉ ~50 KB

/** Ảnh đại diện (chữ cái đầu tên khi chưa có ảnh) — `editable`: chạm để chọn ảnh từ thư viện / xoá ảnh */
export function ProfileAvatar({ user, editable, size = 72 }: { user: Pick<User, "name" | "avatarUrl">; editable?: boolean; size?: number }) {
  const { t } = useI18n();
  const { setUser } = useAuth();
  const [busy, setBusy] = useState(false);

  const upload = async () => {
    try {
      const isPad = Platform.OS === "ios" && Platform.isPad;
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: !isPad,
        aspect: [1, 1],
        quality: 1,
      });
      if (picked.canceled || !picked.assets[0]) return;
      setBusy(true);
      const asset = picked.assets[0];
      // Cắt vuông (trên iPad tự crop chính giữa để tránh lỗi popover cropper của UIKit) → thu nhỏ → JPEG
      let chain = ImageManipulator.manipulate(asset.uri);
      if (isPad && asset.width && asset.height && asset.width !== asset.height) {
        const side = Math.min(asset.width, asset.height);
        chain = chain.crop({
          originX: Math.floor((asset.width - side) / 2),
          originY: Math.floor((asset.height - side) / 2),
          width: side,
          height: side,
        });
      }
      const img = await chain
        .resize({ width: AVATAR_SIZE, height: AVATAR_SIZE })
        .renderAsync();
      const out = await img.saveAsync({
        compress: 0.8,
        format: SaveFormat.JPEG,
      });
      const r = await api<{ user: User }>("/me/avatar", {
        method: "POST",
        body: fileForm(out.uri),
      });
      setUser(r.user);
    } catch (e) {
      showError(e, t("acc.avatarFailed"));
    } finally {
      setBusy(false);
    }
  };
  const remove = () =>
    confirmDestructive(
      t("acc.avatarRemoveConfirm"),
      t("acc.avatarRemoveBody"),
      t("acc.avatarRemove"),
      async () => {
        setBusy(true);
        try {
          setUser(
            (await api<{ user: User }>("/me/avatar", { method: "DELETE" }))
              .user,
          );
        } catch (e) {
          showError(e);
        } finally {
          setBusy(false);
        }
      },
    );
  const menu = () => {
    if (busy) return;
    if (!user.avatarUrl) return upload();
    if (Platform.OS !== "ios") {
      Alert.alert(t("acc.avatarChange"), undefined, [
        { text: t("cancel"), style: "cancel" },
        { text: t("acc.avatarRemove"), style: "destructive", onPress: remove },
        { text: t("acc.avatarPick"), onPress: upload },
      ]);
      return;
    }
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [t("acc.avatarPick"), t("acc.avatarRemove"), t("cancel")],
        destructiveButtonIndex: 1,
        cancelButtonIndex: 2,
      },
      (i) => (i === 0 ? upload() : i === 1 ? remove() : undefined),
    );
  };

  const circle = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: C.buttonBg,
        borderWidth: size < 72 ? 0 : 3,
        borderColor: C.accentSoft,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {user.avatarUrl ? (
        <Image
          source={avatarSource(user.avatarUrl)}
          alt=""
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <Text style={{ color: C.onAccent, fontSize: Math.round(size * 0.36), fontWeight: "800" }}>
          {initials(user.name)}
        </Text>
      )}
      {busy && (
        <View
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.45)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ActivityIndicator color="#fff" />
        </View>
      )}
    </View>
  );
  if (!editable) return circle;

  return (
    <Pressable
      onPress={menu}
      accessibilityRole="button"
      accessibilityLabel={t("acc.avatarChange")}
    >
      {circle}
      {/* Huy hiệu máy ảnh: báo ảnh đại diện đổi được */}
      <View
        style={{
          position: "absolute",
          right: -2,
          bottom: -2,
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: C.card2,
          borderWidth: 2,
          borderColor: C.card,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <SymbolView name="camera.fill" size={11} tintColor={C.text} />
      </View>
    </Pressable>
  );
}
