export type PublicReview = {
  id: string;
  rating: number;
  feedback: string;
  createdAt: string;
  author: null | {
    displayName: string;
    avatar: string | null;
  };
};

export type OwnReview = {
  id: string;
  rating: number;
  feedback: string | null;
  showFeedback: boolean;
  isAnonymous: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ReviewFormValues = {
  rating: number;
  feedback: string;
  showFeedback: boolean;
  isAnonymous: boolean;
};
