
import axios from "axios";

const SMS_TIMEOUT_MS = Number(process.env.SMS_TIMEOUT_MS ?? 10000);

export type SendSmsResult = {
  success: boolean;
  message: string;
  statusCode?: number;
};

export const sendSMS = async (
  to: string,
  message: string,
): Promise<SendSmsResult> => {
  const token = process.env.TOKEN;
  const url = process.env.PHONE;

  if (!url) {
    return {
      success: false,
      message: "SMS provider URL is missing (PHONE env var)",
    };
  }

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

    return {
      success: false,
      message: `SMS request failed${errorCode ? ` (${errorCode})` : ""}: ${errorMessage}`,
      statusCode: providerStatus,
    };
  }
};