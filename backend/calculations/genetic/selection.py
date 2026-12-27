import random

def tournament(population, scores, rng, size=3):
    '''
    Picks `size` chromosomes at random and returns a copy of the fittest one
    '''
    positions = rng.sample(range(len(population)), size)
    highest = max(positions,key=lambda i:scores[i] )
    return list(population[highest])

def selection(population, scores, rng):
    '''
    Returns the parents for the next generation, one per chromosome
    in the population. Fitter chromosomes are likely to appear more than once
    '''
    return [tournament(population, scores, rng) for _ in range(len(population))]