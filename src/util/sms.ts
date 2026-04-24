import axios from "axios";

export const sendSMS = async (to: string, message: string) => {
  const url = process.env.PHONE!;
  const token = process.env.TOKEN!;

  const res = await axios.post(
    url,
    { to, message },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: token,
      },
      timeout: 15000, 
    },
  );

  return res.data;
};