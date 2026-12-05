import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { getTrackingPermissionsAsync, PermissionStatus, requestTrackingPermissionsAsync } from "expo-tracking-transparency";
import mobileAds, {
  AdEventType,
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  InterstitialAd,
  TestIds,
} from "react-native-google-mobile-ads";

/**
 * Quảng cáo AdMob (chỉ iOS — chưa có app Android trên AdMob).
 * Thứ tự bắt buộc: hỏi đồng ý GDPR (UMP) → hỏi ATT → khởi tạo SDK → mới gắn banner.
 * Bản dev dùng đơn vị thử nghiệm của Google để không bị tính là click giả.
 */
export const ADS_ENABLED = Platform.OS === "ios";
export const BANNER_UNIT_ID = __DEV__ ? TestIds.ADAPTIVE_BANNER : "ca-app-pub-5590145594898560/4657269495";
const INTERSTITIAL_UNIT_ID = __DEV__ ? TestIds.INTERSTITIAL : "ca-app-pub-5590145594898560/8668590712";

type State = { ready: boolean; privacyOptions: boolean };
let state: State = { ready: false, privacyOptions: false };
const subs = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  subs.forEach((f) => f());
};
const subscribe = (cb: () => void) => {
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
};

/** true khi đã được phép xin quảng cáo và SDK đã khởi tạo xong */
export const useAdsReady = () => useSyncExternalStore(subscribe, () => state.ready);
/** true khi người dùng ở vùng cần nút "Tuỳ chọn quảng cáo" (EU/GDPR) */
export const useAdPrivacyOptions = () => useSyncExternalStore(subscribe, () => state.privacyOptions);

let started = false;

async function startSdk() {
  if (state.ready) return;
  const { canRequestAds, privacyOptionsRequirementStatus } = await AdsConsent.getConsentInfo();
  set({ privacyOptions: privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED });
  if (!canRequestAds) return;
  // ATT sau GDPR: nếu AdMob đã bật thông báo IDFA thì UMP tự hỏi rồi, khi đó trạng thái không còn "chưa hỏi"
  const att = await getTrackingPermissionsAsync().catch(() => null);
  if (att?.status === PermissionStatus.UNDETERMINED) await requestTrackingPermissionsAsync().catch(() => {});
  await mobileAds().initialize();
  set({ ready: true });
  loadInterstitial();
}

/** Gọi một lần lúc mở app */
export function initAds() {
  if (!ADS_ENABLED || started) return;
  started = true;
  AdsConsent.gatherConsent()
    .catch(() => {}) // lỗi mạng: UMP vẫn dùng trạng thái đồng ý của lần trước
    .then(startSdk)
    .catch(() => {});
}

/** Mở lại form đồng ý của Google để người dùng đổi / rút lại lựa chọn */
export async function showAdPrivacyOptions() {
  await AdsConsent.showPrivacyOptionsForm();
  await startSdk().catch(() => {});
}

/*
 * Quảng cáo xen kẽ (toàn màn hình) — chỉ dùng cho Lái xe và LiD, hiện khi người dùng rời một lượt làm bài.
 * Tải sẵn sau khi SDK sẵn sàng; giới hạn tần suất để không phiền: cách nhau ≥ 4 phút và không hiện trong 2 phút đầu mở app.
 */
const INTERSTITIAL_GAP_MS = 4 * 60_000;
let interstitial: InterstitialAd | null = null;
let interstitialLoading = false;
let lastShownAt = Date.now() - INTERSTITIAL_GAP_MS + 2 * 60_000;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

function loadInterstitial() {
  if (!state.ready || interstitialLoading || interstitial?.loaded) return;
  if (!interstitial) {
    interstitial = InterstitialAd.createForAdRequest(INTERSTITIAL_UNIT_ID);
    interstitial.addAdEventListener(AdEventType.LOADED, () => {
      interstitialLoading = false;
    });
    interstitial.addAdEventListener(AdEventType.ERROR, () => {
      interstitialLoading = false;
      // Không có quảng cáo / lỗi mạng: thử lại sau, không dồn yêu cầu liên tục
      if (!retryTimer)
        retryTimer = setTimeout(() => {
          retryTimer = null;
          loadInterstitial();
        }, 60_000);
    });
    interstitial.addAdEventListener(AdEventType.CLOSED, () => {
      interstitialLoading = false;
      loadInterstitial(); // tải sẵn quảng cáo cho lần sau
    });
  }
  interstitialLoading = true;
  interstitial.load();
}

/** Hiện quảng cáo xen kẽ nếu đã tải xong và đã đủ khoảng cách từ lần trước; không thì bỏ qua lặng lẽ */
export function maybeShowInterstitial() {
  if (!ADS_ENABLED || !state.ready) return;
  if (!interstitial?.loaded) {
    loadInterstitial();
    return;
  }
  if (Date.now() - lastShownAt < INTERSTITIAL_GAP_MS) return;
  lastShownAt = Date.now();
  interstitial.show().catch(() => loadInterstitial());
}
