/* The bundled photo library used when listing or editing a house. Every image
   lives in public/img, so the demo works offline. A real build would upload to
   object storage and keep the same shape. */
export const HOUSE_PHOTO_LIBRARY: { label: string; url: string }[] = [
  { label: "Living room", url: "/img/p7587828-1200x800.jpeg" },
  { label: "Studio", url: "/img/p30386991-1200x800.jpeg" },
  { label: "Family house", url: "/img/p6920439-1200x800.jpeg" },
  { label: "Quiet lane", url: "/img/p7546648-1200x800.jpeg" },
  { label: "Bedroom", url: "/img/house1-bedroom.jpg" },
  { label: "Kitchen", url: "/img/house1-kitchen.jpg" },
  { label: "Bathroom", url: "/img/house1-bath.jpg" },
  { label: "Sitting room", url: "/img/house4-living.jpg" },
  { label: "Dining area", url: "/img/house4-kitchen.jpg" },
  { label: "Second bedroom", url: "/img/house3-bedroom.jpg" },
];

/** How many photos a listing may carry, in the form and in the manager. */
export const MAX_HOUSE_PHOTOS = 8;

/** The posting form starts compact; the manager can add more later. */
export const MAX_HOUSE_PHOTOS_ON_POST = 5;
