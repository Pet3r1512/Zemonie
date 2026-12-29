import z from "zod";

const amountSchema = z.number().positive();

export default amountSchema;
