export type Message = { 
  role: "user" | "assistant"; 
  content: string 
};

export type Session = {
  id: string;
  title: string;
  created_at: string;
  model: string;
  personality: string;
};
