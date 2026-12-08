import { firebaseMessaging } from "./firebase-admin";
import { createNormalNotification } from "./club-owner-push-notification";

const DEVICE_TOKEN_UID = "api::device-token.device-token" as any;

export interface PushNotificationOptions {
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: string;
  saveInAppNotification?: boolean;
}

export interface ClientCheckinPushInfo {
  userId: number;
  gymName: string;
  checkinType: "membership" | "trial" | string;
  checkinId?: string | number;
  clubId?: string | number;
}

function isExpoToken(token: string): boolean {
  return (
    token.startsWith("ExpoPushToken[") ||
    token.startsWith("ExponentPushToken[")
  );
}

function stringifyNotificationData(
  data?: Record<string, any>
): Record<string, string> {
  const stringified: Record<string, string> = {};
  if (!data) return stringified;
  for (const [key, val] of Object.entries(data)) {
    if (val === undefined || val === null) continue;
    stringified[key] =
      typeof val === "object" ? JSON.stringify(val) : String(val);
  }
  return stringified;
}

/**
 * Send a push notification to all active devices registered for a user.
 * Supports both Expo Push Tokens and native Firebase Cloud Messaging (FCM) tokens.
 */
export async function sendPushNotification(
  userId: number,
  options: PushNotificationOptions
) {
  try {
    const {
      title,
      body,
      data = {},
      sound = "default",
      saveInAppNotification = true,
    } = options;

    if (!userId) {
      return {
        success: false,
        sent: 0,
        message: "Missing target userId",
      };
    }

    if (saveInAppNotification) {
      try {
        await createNormalNotification(userId, title, body);
      } catch (notifErr) {
        strapi.log.warn(
          `[Push] Failed to save normal notification for user ${userId}:`,
          notifErr
        );
      }
    }

    /* ================= GET ACTIVE DEVICES ================= */

    const devices = await strapi.db
      .query(DEVICE_TOKEN_UID)
      .findMany({
        where: {
          users_permissions_user: userId,
          isActive: true,
        },
      });

    if (!devices.length) {
      return {
        success: false,
        sent: 0,
        message: "No active devices found",
      };
    }

    /* ================= SEPARATE EXPO VS FCM TOKENS ================= */

    const expoTokens: string[] = [];
    const fcmTokens: string[] = [];

    for (const device of devices) {
      const token = device?.token?.trim();
      if (!token) continue;

      if (isExpoToken(token)) {
        if (!expoTokens.includes(token)) expoTokens.push(token);
      } else if (!fcmTokens.includes(token)) {
        fcmTokens.push(token);
      }
    }

    const totalTokens = expoTokens.length + fcmTokens.length;
    if (!totalTokens) {
      return {
        success: false,
        sent: 0,
        message: "No valid push tokens found",
      };
    }

    const results: any[] = [];
    let sentCount = 0;

    /* ================= SEND TO EXPO ================= */

    if (expoTokens.length > 0) {
      const messages = expoTokens.map((token) => ({
        to: token,
        sound,
        priority: "high",
        channelId: "default",
        title,
        body,
        data,
      }));

      await Promise.allSettled(
        messages.map(async (msg) => {
          try {
            const res = await fetch("https://exp.host/--/api/v2/push/send", {
              method: "POST",
              headers: {
                Accept: "application/json",
                "Accept-Encoding": "gzip, deflate",
                "Content-Type": "application/json",
              },
              body: JSON.stringify([msg]),
            });
            const json: any = await res.json();
            results.push({
              provider: "expo",
              token: msg.to,
              status: res.status,
              response: json,
            });

            const ticket = Array.isArray(json?.data) ? json.data[0] : null;
            if (ticket?.status === "ok" || (!ticket && res.ok)) {
              sentCount++;
            }
          } catch (err: any) {
            results.push({
              provider: "expo",
              token: msg.to,
              error: err.message || "Failed to send",
            });
          }
        })
      );
    }

    /* ================= SEND TO FIREBASE (FCM) ================= */

    if (fcmTokens.length > 0 && firebaseMessaging) {
      try {
        const fcmResponse = await firebaseMessaging.sendEachForMulticast({
          tokens: fcmTokens,
          notification: {
            title,
            body,
          },
          data: stringifyNotificationData(data),
          android: {
            priority: "high",
            notification: {
              sound: "default",
              channelId: "default",
            },
          },
          apns: {
            payload: {
              aps: {
                sound: "default",
              },
            },
          },
        });

        sentCount += fcmResponse.successCount;
        results.push({
          provider: "fcm",
          successCount: fcmResponse.successCount,
          failureCount: fcmResponse.failureCount,
        });
      } catch (fcmErr: any) {
        strapi.log.warn("[Push] FCM dispatch error:", fcmErr);
        results.push({
          provider: "fcm",
          error: fcmErr.message || "Failed to send FCM push",
        });
      }
    }

    strapi.log.info(
      `Push processed for user ${userId}: ${sentCount}/${totalTokens} device(s)`
    );

    return {
      success: sentCount > 0,
      sent: sentCount,
      results,
    };
  } catch (error) {
    strapi.log.error("Push notification failed", error);

    return {
      success: false,
      sent: 0,
      message: "Push notification failed",
    };
  }
}

/**
 * Send push notification to a client after their QR code is scanned by a gym owner.
 */
export async function sendClientCheckinPushNotification(
  info: ClientCheckinPushInfo
) {
  const { userId, gymName, checkinType, checkinId, clubId } = info;
  const displayGym = gymName || "your gym";
  const isTrial = checkinType === "trial";

  return sendPushNotification(userId, {
    title: isTrial ? "Free Trial Checked In!" : "Gym Check-In Confirmed!",
    body: isTrial
      ? `Your free trial check-in at ${displayGym} is confirmed. Have a great workout!`
      : `Welcome to ${displayGym}! Your gym visit has been recorded.`,
    data: {
      type: "QR_CHECKIN_SUCCESS",
      screen: "VisitScreen",
      route: "/(tabs)/transactions",
      tab: "visits",
      checkinType: String(checkinType || "membership"),
      checkinId: checkinId !== undefined && checkinId !== null ? String(checkinId) : "",
      clubId: clubId !== undefined && clubId !== null ? String(clubId) : "",
      gymName: String(displayGym),
      checkinTime: new Date().toISOString(),
    },
  });
}