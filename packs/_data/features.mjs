const p = (t) => `<p>${t}</p>`;

export const features = [
  { kind: "pro", roll: 1, name: "Automatic Doors", description: p("You can open or close the vehicle doors remotely.") },
  { kind: "pro", roll: 2, name: "Built Tough", wearBonus: 1, description: p("This vehicle's Wear Clock is one tick larger.") },
  { kind: "pro", roll: 3, name: "Great Acceleration", description: p("You can reach top speeds very quickly.") },
  { kind: "pro", roll: 4, name: "Great CDs", description: p("Every Upkeep Phase, one traveler may choose a song to listen to. They gain 1 heroism. This can only happen once per Upkeep Phase and can't move to another vehicle.") },
  { kind: "pro", roll: 5, name: "Offroad Tires and Shocks", description: p("This vehicle has increased endurance when off the road or on difficult terrain.") },
  { kind: "pro", roll: 6, name: "Roomy", storageBonus: 1, description: p("This vehicle has +1 storage.") },

  { kind: "major", roll: 1, name: "Bad Brakes", description: p("Sometimes you need to stop, but you don't stop.") },
  { kind: "major", roll: 2, name: "Bald Tires", description: p("The vehicle slides easily on water, snow, ice, or hills.") },
  { kind: "major", roll: 3, name: "Faulty Battery", description: p("The vehicle won't start sometimes and requires jump starting.") },
  { kind: "major", roll: 4, name: "Jittery Steering", description: p("Occasionally, the steering wheel disconnects from the axle, making steering impossible; if it gets jerked back hard enough, it usually reconnects.") },
  { kind: "major", roll: 5, name: "Overheating", description: p("At increased speeds, the vehicle may overheat and potentially damage itself.") },
  { kind: "major", roll: 6, name: "Stuttering Brakes", description: p("Sometimes, your brakes activate without your choice.") },

  { kind: "minor", roll: 1, name: "Broken Headlights", description: p("The headlights don't function, limiting your ability to drive at night.") },
  { kind: "minor", roll: 2, name: "Broken Window", description: p("A window lets in snow and cold; the person sitting next to this window takes 1 harm every Upkeep Phase.") },
  { kind: "minor", roll: 3, name: "Cracked Windshield", description: p("The windshield provides reduced protection if struck.") },
  { kind: "minor", roll: 4, name: "Damaged Radio", description: p("This vehicle's radio doesn't function; you can't use it to listen to signals or play music with it.") },
  { kind: "minor", roll: 5, name: "Malfunctioning Sensors", description: p("The dashboard is broken and doesn't indicate oil and gas levels, mileage, or speed.") },
  { kind: "minor", roll: 6, name: "Slow Starter", description: p("Due to a freezing fuel line, this vehicle takes longer than normal to start.") },

  { kind: "mod", name: "Add a Pro", description: p("Pick a pro from the table, or work with the Atlas to write a new one. Apply it to the vehicle (drag the pro onto the vehicle and delete this).") },
  { kind: "mod", name: "Remove a Con", description: p("Choose one Major Issue or Minor Issue on the vehicle and cross it out (delete it, and this).") },
  { kind: "mod", name: "Built-in Camper", description: p("The vehicle is expanded, and contains a living and sleeping area — maybe even a kitchen. Every Upkeep Phase, either heal 1 harm from or give 1 heroism to a member of the caravan.") },
  { kind: "mod", name: "CV/Ham Radio", description: p("This radio modification lets you receive longer range signals and transmit your own. Add a Radio update during each Travel Phase: the Atlas gives information, and the players may send radio messages.") },
  { kind: "mod", name: "Lift Kit", description: p("The vehicle's chassis is lifted higher up. You can now drive on most offroad terrain without penalties.") },
  { kind: "mod", name: "Mounted Machine Gun", description: p("A traveler can use this twice per Phase to make a 3d Take Aim gambit from the vehicle (Near, Targets 3).") },
  { kind: "mod", name: "OEM Rack", storageBonus: 6, description: p("With a rack, you can attach bicycles, additional storage, and other items onto the roof. Increase vehicle storage by 6.") },
  { kind: "mod", name: "Soft Top / Removable Hard Top", restriction: "Truck & Offroader only", description: p("The top covers your trunk and storage area, allowing it to be used for sleeping or more secure storage. Your caravan's possessions and members are difficult for NPCs to assess or inspect.") },
  { kind: "mod", name: "Tire Chains", description: p("These chains make ice driving far safer. Gain +1d to Drive a Car while on low-friction surfaces.") },
  { kind: "mod", name: "Roll Cage", wearBonus: 1, description: p("This structure protects your vehicle in case it rolls. Increase the size of the Wear Clock by 1, and immediately remove one tick.") },
  { kind: "mod", name: "Winch", description: p("With this, you can drag and lift all sorts of things. You may drag any wheeled object of your vehicle's weight or less.") },
];
