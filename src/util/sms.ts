import axios from "axios";

export const sendSMS = async (to: string, message: string) => {
  const url = process.env.PHONE;
  const token = process.env.TOKEN;

  const response = await axios({
    method: "POST",
    url,
    data: { to, message },
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
      Connection: "close", // 🔥 important
    },
    timeout: 30000,
    proxy: false,
    decompress: false,
    validateStatus: () => true,
  });

  return response.data;
};