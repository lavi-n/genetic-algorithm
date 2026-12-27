// Genetic algorithm settings: default and accepted range for each.
export const GA_SETTINGS = {
  population_size: { label: 'Population size', default: 20, min: 5, max: 25, integer: true },
  max_generations: { label: 'Maximum generations', default: 500, min: 20, max: 500000, integer: true },
  crossover_probability: { label: 'Crossover probability', default: 0.97, min: 0, max: 1 },
  mutation_probability: { label: 'Mutation probability', default: 0.00005, min: 0, max: 0.005 },
};
