import argparse
import importlib.util
import json
import sys
from pathlib import Path


MAX_RECORDS = 100
DEFAULT_DATASET = Path(r"C:\datasets\code-contests\code_contests_valid.riegeli")
DEFAULT_READER = Path(r"C:\datasets\code-contests\inspect_dataset.py")


def load_existing_reader(reader_path):
    reader_directory = str(reader_path.parent)
    if reader_directory not in sys.path:
        sys.path.insert(0, reader_directory)

    spec = importlib.util.spec_from_file_location("code_contests_inspect_dataset", reader_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load existing extractor: {reader_path}")

    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_to_dict(test):
    result = {}
    if test.HasField("input"):
        result["input"] = test.input
    if test.HasField("output"):
        result["output"] = test.output
    return result


def problem_to_import_record(problem, protobuf_module):
    record = {
        "name": problem.name,
        "source": protobuf_module.ContestProblem.Source.Name(problem.source),
        "description": problem.description,
        "public_tests": [test_to_dict(test) for test in problem.public_tests],
        "private_tests": [test_to_dict(test) for test in problem.private_tests],
    }

    if problem.HasField("difficulty"):
        record["difficulty"] = protobuf_module.ContestProblem.Difficulty.Name(
            problem.difficulty
        )
    if problem.HasField("cf_contest_id"):
        record["cf_contest_id"] = problem.cf_contest_id
    if problem.HasField("cf_index"):
        record["cf_index"] = problem.cf_index
    if problem.HasField("cf_points"):
        record["cf_points"] = problem.cf_points
    if problem.HasField("cf_rating"):
        record["cf_rating"] = problem.cf_rating
    if problem.cf_tags:
        record["cf_tags"] = list(problem.cf_tags)
    if problem.HasField("time_limit"):
        record["time_limit"] = {
            "seconds": problem.time_limit.seconds,
            "nanos": problem.time_limit.nanos,
            "total_ms": (
                problem.time_limit.seconds * 1000
                + problem.time_limit.nanos / 1_000_000
            ),
        }
    if problem.HasField("memory_limit_bytes"):
        record["memory_limit_bytes"] = problem.memory_limit_bytes
    if problem.HasField("input_file"):
        record["input_file"] = problem.input_file
    if problem.HasField("output_file"):
        record["output_file"] = problem.output_file

    return record


def ensure_output_is_external(output_path):
    repository_root = Path(__file__).resolve().parents[2]
    output_resolved = output_path.resolve()
    try:
        output_resolved.relative_to(repository_root)
    except ValueError:
        return
    raise ValueError(f"JSONL output must be outside the repository: {repository_root}")


def main():
    parser = argparse.ArgumentParser(
        description=(
            "Stream a bounded prefix of the CodeContests validation split through "
            "the existing Riegeli reader and write importer-safe JSONL."
        )
    )
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--reader", type=Path, default=DEFAULT_READER)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--max-records", type=int, default=MAX_RECORDS)
    args = parser.parse_args()

    if args.max_records < 1 or args.max_records > MAX_RECORDS:
        parser.error(f"--max-records must be between 1 and {MAX_RECORDS}")
    if not args.dataset.is_file():
        parser.error(f"Validation dataset not found: {args.dataset}")
    if not args.reader.is_file():
        parser.error(f"Existing Riegeli reader not found: {args.reader}")

    ensure_output_is_external(args.output)
    args.output.parent.mkdir(parents=True, exist_ok=True)

    reader_module = load_existing_reader(args.reader)
    reader = reader_module.RiegeliStreamReader(str(args.dataset))
    count = 0
    try:
        with args.output.open("w", encoding="utf-8", newline="\n") as output:
            for problem in reader.read_records(args.max_records):
                record = problem_to_import_record(
                    problem, reader_module.contest_problem_pb2
                )
                output.write(json.dumps(record, ensure_ascii=False, separators=(",", ":")))
                output.write("\n")
                count += 1
    finally:
        reader.close()

    print(f"Dataset split: validation")
    print(f"Records extracted: {count}")
    print(f"JSONL output: {args.output.resolve()}")
    print("Generated tests and all solution source code were excluded.")
    if count < args.max_records:
        print("Reached end of source data before the requested extraction bound.")


if __name__ == "__main__":
    main()
