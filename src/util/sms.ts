
import axios from "axios";
import { Logger } from "@nestjs/common";

const SMS_TIMEOUT_MS = Number(process.env.SMS_TIMEOUT_MS ?? 10000);
const smsLogger = new Logger("SmsService");

export type SendSmsResult = {
  success: boolean;
  message: string;
  statusCode?: number;
};

export const sendSMS = async (
  to: string,
  message: string,
): Promise<SendSmsResult> => {
  const startedAt = Date.now();
  const token = process.env.TOKEN;
  const url = process.env.PHONE;

  if (!url) {
    smsLogger.error("SMS skipped: PHONE env var is missing");
    return {
      success: false,
      message: "SMS provider URL is missing (PHONE env var)",
    };
  }

  const host = (() => {
    try {
      return new URL(url).host;
    } catch {
      return "invalid-url";
    }
  })();

  smsLogger.log(
    `SMS request started | host=${host} | timeoutMs=${SMS_TIMEOUT_MS} | tokenSet=${Boolean(token)} | to=${to}`,
  );

  try {
    const response = await axios.post(
      url,
      { to, message },
      {
        headers: {
          Authorization: `${token ?? ""}`,
        },
        timeout: SMS_TIMEOUT_MS,
      },
    );

    if (response.status >= 200 && response.status < 300) {
      smsLogger.log(
        `SMS request completed | host=${host} | status=${response.status} | durationMs=${Date.now() - startedAt}`,
      );
      return {
        success: true,
        message: "SMS sent successfully",
        statusCode: response.status,
      };
    }

    return {
      success: false,
      message: `SMS not sent. Provider returned ${response.status}`,
      statusCode: response.status,
    };
  } catch (error: any) {
    const providerStatus = error?.response?.status as number | undefined;
    const errorCode = error?.code as string | undefined;
    const errorMessage = error?.message ?? "Unknown SMS error";
    const durationMs = Date.now() - startedAt;

    smsLogger.error(
      `SMS request failed | host=${host} | durationMs=${durationMs} | providerStatus=${providerStatus ?? "n/a"} | errorCode=${errorCode ?? "n/a"} | errorMessage=${errorMessage}`,
    );

    return {
      success: false,
      message: `SMS request failed${errorCode ? ` (${errorCode})` : ""}: ${errorMessage}`,
      statusCode: providerStatus,
    };
  }
};