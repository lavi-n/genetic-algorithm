import random
from calculations.genetic.population import initialise_population
from calculations.genetic.fitness import evaluate_population, decode_chromosome
from calculations.genetic.selection import selection
from calculations.genetic.crossover_mutation import create_offspring
from constants.geneticConstants import (
    BITS_PER_PARAMETER, FIT_PARAMETERS, RANDOM_SEED)


def build_bounds(fit_type, limits):
    '''
    Returns one (low, high) pair for every fitted value. Each layer is listed
    once, so all copies of a repeated layer share the same genes
    '''
    return [layer_limits[name]
            for layer_limits in limits
            for name in FIT_PARAMETERS[fit_type]]


def run_genetic_algorithm(fit):
    '''
    Runs the whole fit and returns only the final result
    '''
    for step in iterate_genetic_algorithm(fit):
        pass
    return step


def iterate_genetic_algorithm(fit):
    '''
    Yields the progress before the first generation and after each one.
    The last item yielded is the result, which also has "values".

    Always runs the full maximum number of generations
    '''
    bounds = build_bounds(fit.fit_type, fit.limits)
    rng = random.Random(RANDOM_SEED)
    population = initialise_population(fit.population_size, len(bounds) * BITS_PER_PARAMETER, rng)
    scores = evaluate_population(population, bounds, fit)
    best_score = max(scores)
    best = list(population[scores.index(best_score)])
    generation = unchanged = 0

    def progress():
        # skip exact copies of the best, otherwise the two curves are usually identical
        best_values = decode_chromosome(best, bounds, BITS_PER_PARAMETER)
        others = [i for i in range(len(population))
                  if decode_chromosome(population[i], bounds, BITS_PER_PARAMETER) != best_values]
        current = population[max(others, key=lambda i: scores[i])] if others else best
        return {"current_values": decode_chromosome(current, bounds, BITS_PER_PARAMETER),
                "generation": generation, "max_generations": fit.max_generations,
                "unchanged": unchanged, "fitness": best_score,
                "best_values": decode_chromosome(best, bounds, BITS_PER_PARAMETER)}

    yield progress()

    while generation < fit.max_generations:
        generation += 1
        parents = selection(population, scores, rng)
        population = create_offspring(parents, fit.crossover_probability, fit.mutation_probability, rng)
        population[0] = list(best)
        scores = evaluate_population(population, bounds, fit)

        if max(scores) > best_score:
            best_score = max(scores)
            best = list(population[scores.index(best_score)])
            unchanged = 0
        else:
            unchanged += 1
        yield progress()

    yield {"values": decode_chromosome(best, bounds, BITS_PER_PARAMETER),
            "fitness": best_score,
            "generations": generation}