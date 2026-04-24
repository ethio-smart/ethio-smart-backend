import axios from "axios";
import { Logger } from "@nestjs/common";
import * as http from "http";

const smsLogger = new Logger("SmsService");

const agent = new http.Agent({
  family: 4, // force IPv4
});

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
          Authorization: token,
        },
        timeout: 30000,
        httpAgent: agent, // important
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