import random

'''
Creates a population using the chromosome length and population size
'''
def initialise_population(population_size, chromosome_length):
    rng = random.Random()
    population_list = [
        [rng.randint(0, 1) for _ in range(chromosome_length)]
        for _ in range(population_size)
    ]
    return population_list
    
