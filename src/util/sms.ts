import axios from "axios";
import { Logger } from "@nestjs/common";

const smsLogger = new Logger("SmsService");

export const sendSMS = async (
  to: string,
  message: string,
) => {
  const token = process.env.TOKEN;
  const url = process.env.PHONE;

  if (!url) {
    smsLogger.error("PHONE env var is missing");
    return {
      success: false,
      message: "SMS provider URL is missing",
    };
  }

  try {
    const response = await axios.post(
      url,
      {
        to,
        message,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: token, // EXACT match to curl
        },
        timeout: 30000,
      },
    );

    return {
      success: true,
      message: "SMS sent successfully",
      statusCode: response.status,
    };

  } catch (error: any) {
    smsLogger.error(
      `SMS failed | code=${error.code} | message=${error.message}`,
    );

    return {
      success: false,
      message: error.message,
      statusCode: error?.response?.status,
    };
  }
};