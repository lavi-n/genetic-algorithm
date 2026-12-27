import random

def crossover(parent_a, parent_b, probability, rng):
    '''
    With the given probability, swaps the tails of two parents after a
    random cut point. Returns two children
    '''
    child_a = parent_a
    child_b = parent_b
    if rng.random() < probability:
        cut = rng.randint(1, len(parent_a) - 1)
        child_a[cut:], child_b[cut:] = parent_b[cut:], parent_a[cut:]
    return child_a, child_b

def mutate(chromosome, mutation_probability, rng):
    '''
    Returns a copy in which each bit is flipped with the given probability
    '''
    new_chromosome = []
    for bit in chromosome:
        if rng.random() < mutation_probability:
            new_chromosome.append(1 - bit)
        else:
            new_chromosome.append(bit)
    return new_chromosome

def create_offspring(parents, crossover_probability, mutation_probability, rng):
    '''
    Pairs up the parents and returns the same number of new chromosomes
    '''
    offspring = []
    for i in range(0, len(parents),2):
        parent_b = parents[(i + 1) % len(parents)]
        for child in crossover(parents[i], parent_b, crossover_probability, rng):
            offspring.append(mutate(child, mutation_probability, rng))
    return offspring[:len(parents)]
